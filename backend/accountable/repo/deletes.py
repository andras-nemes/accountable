"""The delete rules, each run in one transaction, and the counts for the delete question.

- An organization: its contacts and deals are kept, with no organization.
- A contact: their activities are deleted. Their deals are kept, with no main contact.
- A deal: its activities and stage history are deleted.
- An activity on both a contact and a deal goes when either goes.

A record that loses its link was changed by whoever deleted the other, so it records them.
"""

from sqlalchemy import Engine, delete, update

from accountable.db import activities, contacts, deals, organizations, stage_changes
from accountable.repo.common import count, get_row


def organization_impact(engine: Engine, organization_id: int) -> dict:
    with engine.connect() as conn:
        row = get_row(conn, organizations, organization_id)
        return {
            "name": row["name"],
            "contacts": count(conn, contacts, contacts.c.organization_id == organization_id),
            "deals": count(conn, deals, deals.c.organization_id == organization_id),
        }


def contact_impact(engine: Engine, contact_id: int) -> dict:
    with engine.connect() as conn:
        row = get_row(conn, contacts, contact_id)
        return {
            "name": row["name"],
            "activities": count(conn, activities, activities.c.contact_id == contact_id),
            "deals": count(conn, deals, deals.c.contact_id == contact_id),
        }


def deal_impact(engine: Engine, deal_id: int) -> dict:
    with engine.connect() as conn:
        row = get_row(conn, deals, deal_id)
        return {
            "name": row["name"],
            "activities": count(conn, activities, activities.c.deal_id == deal_id),
            "stage_changes": count(conn, stage_changes, stage_changes.c.deal_id == deal_id),
        }


def delete_organization(engine: Engine, organization_id: int, by: str) -> None:
    with engine.begin() as conn:
        get_row(conn, organizations, organization_id)
        conn.execute(
            update(contacts)
            .where(contacts.c.organization_id == organization_id)
            .values(organization_id=None, updated_by=by)
        )
        conn.execute(
            update(deals).where(deals.c.organization_id == organization_id).values(organization_id=None, updated_by=by)
        )
        conn.execute(delete(organizations).where(organizations.c.id == organization_id))


def delete_contact(engine: Engine, contact_id: int, by: str) -> None:
    with engine.begin() as conn:
        get_row(conn, contacts, contact_id)
        conn.execute(delete(activities).where(activities.c.contact_id == contact_id))
        conn.execute(update(deals).where(deals.c.contact_id == contact_id).values(contact_id=None, updated_by=by))
        conn.execute(delete(contacts).where(contacts.c.id == contact_id))


def delete_deal(engine: Engine, deal_id: int) -> None:
    with engine.begin() as conn:
        get_row(conn, deals, deal_id)
        conn.execute(delete(activities).where(activities.c.deal_id == deal_id))
        conn.execute(delete(stage_changes).where(stage_changes.c.deal_id == deal_id))
        conn.execute(delete(deals).where(deals.c.id == deal_id))


def delete_activity(engine: Engine, activity_id: int) -> None:
    with engine.begin() as conn:
        get_row(conn, activities, activity_id)
        conn.execute(delete(activities).where(activities.c.id == activity_id))
