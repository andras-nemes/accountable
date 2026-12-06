"""Every dashboard figure against a small data set with the answers worked out by hand.

Today is Saturday 5 December 2026, so the 12 months are January to December 2026.
"""

from datetime import date, datetime

import pytest

from accountable.repo import dashboard as d

from . import factory as f

TODAY = date(2026, 12, 5)


def dt(text):
    return datetime.fromisoformat(text)


def history(*steps):
    return [(stage, dt(when)) for stage, when in steps]


@pytest.fixture
def data(engine):
    c = f.contact(engine, "Dana Okafor")
    ids = {}
    # Won
    ids["W1"] = f.deal(
        engine,
        "W1",
        stage="won",
        value=10_000,
        close_date=date(2026, 12, 2),
        created_at=dt("2026-10-01T09:00"),
        history=history(
            ("new", "2026-10-01T09:00"),
            ("qualified", "2026-10-10T09:00"),
            ("proposal", "2026-10-20T09:00"),
            ("negotiation", "2026-11-10T09:00"),
            ("won", "2026-12-02T09:00"),
        ),
    )
    ids["W2"] = f.deal(
        engine,
        "W2",
        stage="won",
        value=20_000,
        close_date=date(2026, 10, 15),
        created_at=dt("2026-09-01T09:00"),
        history=history(("new", "2026-09-01T09:00"), ("proposal", "2026-09-20T09:00"), ("won", "2026-10-15T09:00")),
    )
    ids["W3"] = f.deal(
        engine,
        "W3",
        stage="won",
        value=5_000,
        close_date=date(2026, 10, 20),
        created_at=dt("2025-06-01T09:00"),
        history=history(("new", "2025-06-01T09:00"), ("won", "2026-10-20T09:00")),
    )
    ids["W4"] = f.deal(
        engine,
        "W4",
        stage="won",
        value=7_000,
        close_date=date(2025, 12, 20),
        created_at=dt("2025-11-01T09:00"),
        history=history(("new", "2025-11-01T09:00"), ("won", "2025-12-20T09:00")),
    )
    # Lost
    ids["L1"] = f.deal(
        engine,
        "L1",
        stage="lost",
        value=8_000,
        close_date=date(2026, 11, 10),
        created_at=dt("2026-08-01T09:00"),
        history=history(
            ("new", "2026-08-01T09:00"),
            ("qualified", "2026-08-10T09:00"),
            ("proposal", "2026-09-01T09:00"),
            ("lost", "2026-11-10T09:00"),
        ),
    )
    ids["L2"] = f.deal(
        engine,
        "L2",
        stage="lost",
        value=3_000,
        close_date=date(2026, 3, 5),
        created_at=dt("2026-02-01T09:00"),
        history=history(("new", "2026-02-01T09:00"), ("lost", "2026-03-05T09:00")),
    )
    # Open
    ids["O1"] = f.deal(
        engine, "O1", stage="new", value=1_000, close_date=date(2027, 1, 10), created_at=dt("2026-11-01T09:00")
    )
    ids["O2"] = f.deal(
        engine, "O2", stage="qualified", value=4_000, close_date=date(2026, 12, 1), created_at=dt("2026-06-01T09:00")
    )
    ids["O3"] = f.deal(
        engine,
        "O3",
        stage="proposal",
        value=12_000,
        probability=60,
        close_date=date(2026, 12, 20),
        created_at=dt("2026-04-01T09:00"),
        history=history(("new", "2026-04-01T09:00"), ("proposal", "2026-05-01T09:00")),
    )
    ids["O4"] = f.deal(
        engine,
        "O4",
        stage="negotiation",
        value=30_000,
        close_date=date(2026, 11, 30),
        created_at=dt("2026-05-01T09:00"),
        history=history(
            ("new", "2026-05-01T09:00"),
            ("qualified", "2026-05-10T09:00"),
            ("proposal", "2026-06-01T09:00"),
            ("negotiation", "2026-07-01T09:00"),
            ("won", "2026-08-01T09:00"),
            ("negotiation", "2026-08-05T09:00"),
        ),
    )
    ids["O5"] = f.deal(engine, "O5", stage="new", value=2_000, created_at=dt("2025-01-01T09:00"))

    # Follow-ups
    deal = ids["O1"]
    ids["F1"] = f.activity(
        engine, "F1 overdue", deal_id=deal, follow_up_date=date(2026, 12, 1), occurred_at=dt("2026-11-20T09:00")
    )
    ids["F2"] = f.activity(
        engine, "F2 today", contact_id=c, follow_up_date=date(2026, 12, 5), occurred_at=dt("2026-11-21T09:00")
    )
    ids["F3"] = f.activity(
        engine, "F3 in a week", deal_id=deal, follow_up_date=date(2026, 12, 12), occurred_at=dt("2026-11-22T09:00")
    )
    ids["F4"] = f.activity(
        engine, "F4 too far", deal_id=deal, follow_up_date=date(2026, 12, 13), occurred_at=dt("2026-11-23T09:00")
    )
    ids["F5"] = f.activity(
        engine,
        "F5 done",
        deal_id=deal,
        follow_up_date=date(2026, 11, 20),
        done=True,
        occurred_at=dt("2026-11-24T09:00"),
    )
    ids["F6"] = f.activity(engine, "F6 no follow-up", deal_id=deal, occurred_at=dt("2026-11-25T09:00"))
    ids["F7"] = f.activity(
        engine, "F7 oldest overdue", deal_id=deal, follow_up_date=date(2026, 11, 25), occurred_at=dt("2026-11-26T09:00")
    )
    return ids


def run(engine, fn, *args):
    with engine.connect() as conn:
        return fn(conn, *args)


def test_months_are_the_last_12_including_this_one():
    months = d.months(TODAY)
    assert months[0] == date(2026, 1, 1) and months[-1] == date(2026, 12, 1) and len(months) == 12
    assert d.months(date(2027, 1, 15))[0] == date(2026, 2, 1)
    assert d.window(date(2026, 2, 28)) == (date(2025, 3, 1), date(2026, 2, 28))


def test_revenue_and_deals_won_by_month(engine, data):
    months = run(engine, d.monthly_won, TODAY)
    by_month = {m["month"]: m for m in months}
    assert by_month["2026-12"] == {"month": "2026-12", "value": 10_000, "count": 1, "current": True}
    assert by_month["2026-10"]["value"] == 25_000 and by_month["2026-10"]["count"] == 2
    assert sum(m["value"] for m in months) == 35_000  # W4 closed before the window
    assert [m["current"] for m in months].count(True) == 1
    assert by_month["2026-01"]["value"] == 0

    summary = d.revenue_summary(months)
    assert summary == {"total": 35_000, "this_month": 10_000, "best_month": {"month": "2026-10", "value": 25_000}}


def test_open_value_and_expected_revenue_by_stage(engine, data):
    stages = {s["stage"]: s for s in run(engine, d.open_by_stage)}
    assert list(stages) == ["new", "qualified", "proposal", "negotiation"]
    assert (stages["new"]["count"], stages["new"]["value"], stages["new"]["expected"]) == (2, 3_000, 300)
    assert (stages["qualified"]["value"], stages["qualified"]["expected"]) == (4_000, 1_000)
    assert (stages["proposal"]["value"], stages["proposal"]["expected"]) == (12_000, 7_200)  # hand-set 60%
    assert (stages["negotiation"]["value"], stages["negotiation"]["expected"]) == (30_000, 22_500)
    assert run(engine, d.late_count, TODAY) == 2  # O2 and O4


def test_funnel_including_lost_and_skipped_stages(engine, data):
    funnel = run(engine, d.funnel, TODAY)
    assert [(s["stage"], s["value"], s["count"]) for s in funnel] == [
        ("new", 88_000, 8),
        ("qualified", 84_000, 6),  # W2 skipped Qualified but went further; L2 was lost from New
        ("proposal", 80_000, 5),  # L1 counts up to Proposal, where it was lost
        ("negotiation", 60_000, 3),  # O4 was won and moved back: it counts to Negotiation only
        ("won", 30_000, 2),
    ]
    assert funnel[0]["share"] == 1
    assert funnel[4]["share"] == pytest.approx(30 / 88)


def test_win_rate(engine, data):
    assert run(engine, d.win_rate, TODAY) == {"won": 3, "lost": 2, "rate": 0.6}


def test_follow_ups_overdue_and_due_in_7_days(engine, data):
    items = run(engine, d.follow_ups, TODAY)
    assert [(i["description"], i["due"]) for i in items] == [
        ("F7 oldest overdue", "overdue"),
        ("F1 overdue", "overdue"),
        ("F2 today", "today"),
        ("F3 in a week", "upcoming"),
    ]
    assert items[0]["deal"] == {"id": data["O1"], "name": "O1"}
    assert items[2]["contact"]["name"] == "Dana Okafor"


def test_recent_activity_is_the_10_newest(engine, data):
    recent = run(engine, d.recent_activity)
    assert len(recent) == 10
    expected_order = [
        ("stage_change", "Moved from Negotiation to Won"),  # W1, 2 Dec
        ("stage_change", "Moved from Proposal to Lost"),  # L1, 10 Nov
        ("stage_change", "Moved from Proposal to Negotiation"),  # W1, 10 Nov
        ("activity", "F7 oldest overdue"),  # 26 Nov
    ]
    got = [(e["kind"], e["description"]) for e in recent]
    assert got[0] == expected_order[0]
    times = [e["at"] for e in recent]
    assert times == sorted(times, reverse=True)
    assert ("activity", "F7 oldest overdue") in got[:4]
    assert all(e["description"] != "Created in New" for e in recent)


def test_the_whole_dashboard(engine, data):
    result = d.dashboard(engine, TODAY)
    assert result["headline"] == {
        "won_value": 35_000,
        "won_count": 3,
        "open_value": 49_000,
        "open_count": 5,
        "late_count": 2,
        "expected": 31_000,
        "follow_ups": 4,
        "overdue": 2,
        "due_today": 1,
    }
    assert result["deals_won"]["win_rate"] == 0.6
    assert result["deals_won"]["average"] == pytest.approx(35_000 / 3)
    assert len(result["months"]) == 12 and len(result["funnel"]) == 5


def test_through_the_api(client):
    response = client.get("/api/dashboard?today=2026-12-05")
    assert response.status_code == 200
    body = response.json()
    assert body["today"] == "2026-12-05"
    assert body["headline"]["open_count"] == 0  # a new, empty database in this test
    assert body["deals_won"]["win_rate"] is None


def test_an_empty_database(engine):
    result = d.dashboard(engine, TODAY)
    assert result["revenue"]["best_month"] is None
    assert [s["share"] for s in result["funnel"]] == [0, 0, 0, 0, 0]
    assert result["recent"] == [] and result["follow_ups"] == []
