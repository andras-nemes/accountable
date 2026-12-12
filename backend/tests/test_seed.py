"""The sample data, the performance data, and seeding a new database on startup."""

from datetime import date
from itertools import pairwise

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from accountable.db import activities, contacts, deals, organizations, stage_changes, users
from accountable.repo import dashboard
from accountable.seed.__main__ import reset
from accountable.seed.teammates import TEAMMATE_IDS
from accountable.stages import OPEN_STAGES, STAGES

from .conftest import bearer

TODAY = date(2026, 12, 5)


def all_rows(engine, table):
    with engine.connect() as conn:
        return [dict(r) for r in conn.execute(select(table)).mappings()]


@pytest.fixture
def sample(engine):
    reset(TODAY)
    return engine


def test_sizes(sample):
    assert 10 <= len(all_rows(sample, organizations)) <= 14
    assert len({o["industry"] for o in all_rows(sample, organizations)}) >= 6
    assert 35 <= len(all_rows(sample, contacts)) <= 45
    assert 30 <= len(all_rows(sample, deals)) <= 40
    assert 85 <= len(all_rows(sample, activities)) <= 120


def test_every_stage_and_status(sample):
    assert {d["stage"] for d in all_rows(sample, deals)} == set(STAGES)
    assert {c["status"] for c in all_rows(sample, contacts)} == {"lead", "qualified", "customer"}
    assert {a["type"] for a in all_rows(sample, activities)} == {"note", "call", "email"}


def test_open_deals_close_over_the_next_three_months_and_some_are_late(sample):
    open_deals = [d for d in all_rows(sample, deals) if d["stage"] in OPEN_STAGES]
    late = [d for d in open_deals if d["close_date"] < TODAY]
    assert len(late) >= 2
    ahead = [(d["close_date"] - TODAY).days for d in open_deals if d["close_date"] >= TODAY]
    assert max(ahead) <= 92 and max(ahead) > 60


def test_won_and_lost_in_each_of_the_last_12_months(sample):
    rows = all_rows(sample, deals)
    for first in dashboard.months(TODAY):
        key = (first.year, first.month)
        for stage in ("won", "lost"):
            assert any(d["stage"] == stage and (d["close_date"].year, d["close_date"].month) == key for d in rows), (
                stage,
                key,
            )
    assert all(d["close_date"] <= TODAY for d in rows if d["stage"] in ("won", "lost"))


def test_follow_ups(sample):
    rows = [a for a in all_rows(sample, activities) if a["follow_up_date"]]
    overdue = [a for a in rows if not a["done"] and a["follow_up_date"] < TODAY]
    due_today = [a for a in rows if not a["done"] and a["follow_up_date"] == TODAY]
    next_week = [a for a in rows if not a["done"] and 0 < (a["follow_up_date"] - TODAY).days <= 7]
    assert len(overdue) >= 3
    assert len(due_today) == 1
    assert len(next_week) >= 3
    assert any(a["done"] for a in rows)
    assert all(a["contact_id"] or a["deal_id"] for a in all_rows(sample, activities))


def test_every_deal_has_a_stage_history_that_fits(sample):
    changes = sorted(all_rows(sample, stage_changes), key=lambda c: (c["deal_id"], c["changed_at"], c["id"]))
    by_deal = {}
    for change in changes:
        by_deal.setdefault(change["deal_id"], []).append(change)
    people = {c["id"]: c for c in all_rows(sample, contacts)}
    for deal in all_rows(sample, deals):
        history = by_deal[deal["id"]]
        assert history[0]["from_stage"] is None
        for before, after in pairwise(history):
            assert after["from_stage"] == before["to_stage"]
            assert after["changed_at"] >= before["changed_at"]
        assert history[-1]["to_stage"] == deal["stage"]
        assert history[0]["changed_at"] == deal["created_at"]
        if deal["stage"] in ("won", "lost"):
            assert history[-1]["changed_at"].date() == deal["close_date"]
        if deal["stage"] == "won":
            assert people[deal["contact_id"]]["status"] == "customer"


def test_dates_follow_today(engine):
    reset(date(2030, 6, 15))
    rows = all_rows(engine, deals)
    assert max(d["close_date"] for d in rows if d["stage"] == "won") <= date(2030, 6, 15)
    assert min(d["close_date"] for d in rows if d["stage"] == "won") >= date(2029, 7, 1)


def test_reseeding_replaces_everything(sample, client):
    client.post("/api/organizations", json={"name": "Not in the sample"})
    reset(TODAY)
    names = [o["name"] for o in all_rows(sample, organizations)]
    assert "Not in the sample" not in names
    assert len(names) == len(set(names))
    with sample.connect() as conn:
        assert conn.execute(select(func.min(organizations.c.id))).scalar() == 1


def test_large_data_is_about_the_target_sizes():
    """Counted as built, without writing 27,000 rows, so the test stays under a second. The
    end-to-end speed tests load it into a real database."""
    from accountable.seed.large import build_large

    built = build_large(TODAY)
    assert len(built.people) == 5_000
    assert len(built.deals) == 2_000
    assert len(built.notes) == 20_000
    assert len(built.changes) >= 2_000


def test_a_new_database_gets_the_sample_data_on_startup(test_db):
    from accountable.db import dispose_engine
    from accountable.main import app

    assert not test_db.exists()
    with TestClient(app, headers=bearer()) as client:
        assert client.get("/api/organizations").json()["total"] >= 10
    # An existing database isn't touched on the next start.
    client.post("/api/organizations", json={"name": "Kept"})
    with TestClient(app, headers=bearer()) as client:
        assert client.get("/api/organizations?q=Kept").json()["total"] == 1
    dispose_engine(test_db)


def test_the_teammates_share_the_sample_records(sample):
    assert {r["id"] for r in all_rows(sample, users)} == set(TEAMMATE_IDS)
    for table in (organizations, contacts, deals, activities):
        rows = all_rows(sample, table)
        assert {r["created_by"] for r in rows} == set(TEAMMATE_IDS), table.name
        assert any(r["updated_by"] != r["created_by"] for r in rows), table.name


def test_the_seed_never_resets_supabase(engine, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql://someone@db.example.com:5432/postgres")
    with pytest.raises(SystemExit, match="only resets the local database file"):
        reset(TODAY)


def test_a_first_load_that_failed_is_tried_again_on_the_next_start(test_db):
    """The tables were made, but the sample data never arrived: no one is in users yet."""
    from accountable.db import dispose_engine, get_engine, migrate
    from accountable.main import app

    migrate(get_engine(test_db))
    with TestClient(app, headers=bearer()) as client:
        assert client.get("/api/organizations").json()["total"] >= 10
    dispose_engine(test_db)
