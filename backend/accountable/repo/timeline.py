"""Contact and deal timelines: activities and stage changes, newest first.

A contact's timeline includes the activities and stage changes of the deals where they're
the main contact. It's worked out when it's shown, so it follows the deal if its main
contact changes. A deal's creation isn't shown.
"""

from sqlalchemy import Engine, or_, select

from accountable.db import activities, contacts, deals, stage_changes
from accountable.repo import activities as activity_repo
from accountable.repo.common import get_row, ref
from accountable.schemas import iso_utc
from accountable.stages import describe

deal_contact = contacts.alias("deal_contact")


def stage_change_query():
    return (
        select(
            stage_changes.c.id,
            stage_changes.c.from_stage,
            stage_changes.c.to_stage,
            stage_changes.c.changed_at,
            deals.c.id.label("deal_id"),
            deals.c.name.label("deal_name"),
            deal_contact.c.id.label("contact_id"),
            deal_contact.c.name.label("contact_name"),
        )
        .select_from(
            stage_changes.join(deals, deals.c.id == stage_changes.c.deal_id).outerjoin(
                deal_contact, deal_contact.c.id == deals.c.contact_id
            )
        )
        .where(stage_changes.c.from_stage.is_not(None))
    )


def stage_change_entry(row) -> dict:
    return {
        "kind": "stage_change",
        "id": row["id"],
        "at": iso_utc(row["changed_at"]),
        "from_stage": row["from_stage"],
        "to_stage": row["to_stage"],
        "description": describe(row["from_stage"], row["to_stage"]),
        "deal": ref(row["deal_id"], row["deal_name"]),
        "contact": ref(row["contact_id"], row["contact_name"]),
        "_when": row["changed_at"],
    }


def activity_entry(row) -> dict:
    data = activity_repo.shape(row)
    data["kind"] = "activity"
    data["at"] = data["occurred_at"]
    data["_when"] = row["occurred_at"]
    return data


def merge_entries(entries: list[dict]) -> list[dict]:
    # Newest first. On a tie, stage changes first, then higher ids first.
    entries.sort(key=lambda e: (e["_when"], e["kind"] == "stage_change", e["id"]), reverse=True)
    for entry in entries:
        del entry["_when"]
    return entries


def contact_timeline(engine: Engine, contact_id: int) -> list[dict]:
    with engine.connect() as conn:
        get_row(conn, contacts, contact_id)
        their_deals = select(deals.c.id).where(deals.c.contact_id == contact_id)
        activity_rows = conn.execute(
            activity_repo.base_query().where(
                or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(their_deals))
            )
        ).mappings()
        change_rows = conn.execute(stage_change_query().where(deals.c.contact_id == contact_id)).mappings()
        return merge_entries([activity_entry(r) for r in activity_rows] + [stage_change_entry(r) for r in change_rows])


def deal_timeline(engine: Engine, deal_id: int) -> list[dict]:
    with engine.connect() as conn:
        get_row(conn, deals, deal_id)
        activity_rows = conn.execute(activity_repo.base_query().where(activities.c.deal_id == deal_id)).mappings()
        change_rows = conn.execute(stage_change_query().where(stage_changes.c.deal_id == deal_id)).mappings()
        return merge_entries([activity_entry(r) for r in activity_rows] + [stage_change_entry(r) for r in change_rows])
