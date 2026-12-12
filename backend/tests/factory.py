"""Inserts records straight into the database for tests."""

from datetime import date, datetime

from sqlalchemy import insert, select

from accountable.db import activities, contacts, deals, organizations, stage_changes
from accountable.stages import USUAL_PROBABILITY

T0 = datetime(2026, 1, 1, 9, 0)
BY = "local-priya"  # a made-up teammate, in every test database


def _people(values: dict) -> dict:
    """Who added the record and who last changed it: Priya Shah unless the test says otherwise."""
    values.setdefault("created_by", BY)
    values.setdefault("updated_by", values["created_by"])
    return values


def org(engine, name="Kestrel Logistics", **values):
    with engine.begin() as conn:
        return conn.execute(insert(organizations).values(name=name, **_people(values))).inserted_primary_key[0]


def contact(engine, name="Dana Okafor", **values):
    with engine.begin() as conn:
        return conn.execute(
            insert(contacts).values(name=name, status=values.pop("status", "lead"), **_people(values))
        ).inserted_primary_key[0]


def deal(engine, name="Warehouse scanners", stage="new", value=10_000, history=None, created_at=None, **values):
    """A deal and its stage history. `history` lists (to_stage, when); by default it's created in `stage`."""
    created_at = created_at or T0
    values.setdefault("probability", USUAL_PROBABILITY[stage])
    values.setdefault("position", 0)
    with engine.begin() as conn:
        deal_id = conn.execute(
            insert(deals).values(
                name=name, stage=stage, value=value, created_at=created_at, updated_at=created_at, **_people(values)
            )
        ).inserted_primary_key[0]
        steps = history or [(stage, created_at)]
        previous = None
        for to_stage, when in steps:
            conn.execute(
                insert(stage_changes).values(deal_id=deal_id, from_stage=previous, to_stage=to_stage, changed_at=when)
            )
            previous = to_stage
    return deal_id


def activity(engine, description="Called about pricing", type="call", occurred_at=None, **values):
    with engine.begin() as conn:
        return conn.execute(
            insert(activities).values(
                type=type, description=description, occurred_at=occurred_at or T0, **_people(values)
            )
        ).inserted_primary_key[0]


def row(engine, table, record_id):
    with engine.connect() as conn:
        return conn.execute(select(table).where(table.c.id == record_id)).mappings().first()


def ids(engine, table, *where):
    with engine.connect() as conn:
        return [r.id for r in conn.execute(select(table.c.id).where(*where))]


__all__ = ["activity", "contact", "date", "datetime", "deal", "ids", "org", "row"]
