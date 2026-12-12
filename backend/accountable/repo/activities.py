"""Activities: notes, calls and emails on a contact or a deal, with optional follow-ups."""

from sqlalchemy import Connection, Engine, select, update

from accountable.db import activities, contacts, deals
from accountable.listing import ListParams, plain, run_list, text
from accountable.repo.common import added, get_row, insert_row, join_people, people_columns, ref, shape_people
from accountable.schemas import ActivityIn, ActivityPatch, FieldErrors, to_json

contact_ref = contacts.alias("activity_contact")
deal_ref = deals.alias("activity_deal")


def base_query():
    return select(
        *activities.c,
        *people_columns(),
        contact_ref.c.name.label("contact_name"),
        deal_ref.c.name.label("deal_name"),
    ).select_from(
        join_people(
            activities.outerjoin(contact_ref, contact_ref.c.id == activities.c.contact_id).outerjoin(
                deal_ref, deal_ref.c.id == activities.c.deal_id
            ),
            activities,
        )
    )


def shape(row) -> dict:
    data = to_json(row)
    data["contact"] = ref(data.pop("contact_id"), data.pop("contact_name"))
    data["deal"] = ref(data.pop("deal_id"), data.pop("deal_name"))
    return shape_people(data)


def _get(conn: Connection, activity_id: int) -> dict:
    row = conn.execute(base_query().where(activities.c.id == activity_id)).mappings().first()
    if row is None:
        get_row(conn, activities, activity_id)
    return shape(row)


def _check_links(conn: Connection, contact_id: int | None, deal_id: int | None) -> None:
    if contact_id is None and deal_id is None:
        raise FieldErrors({"contact_id": "Choose a contact or a deal"})
    if contact_id is not None and not conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first():
        raise FieldErrors({"contact_id": "Choose a contact from the list"})
    if deal_id is not None and not conn.execute(select(deals.c.id).where(deals.c.id == deal_id)).first():
        raise FieldErrors({"deal_id": "Choose a deal from the list"})


def list_activities(
    engine: Engine, params: ListParams, contact_id: int | None = None, deal_id: int | None = None
) -> dict:
    query = base_query()
    if contact_id is not None:
        query = query.where(activities.c.contact_id == contact_id)
    if deal_id is not None:
        query = query.where(activities.c.deal_id == deal_id)
    sortables = {
        "occurred_at": plain(activities.c.occurred_at),
        "type": text(activities.c.type),
        "follow_up_date": plain(activities.c.follow_up_date),
    }
    with engine.connect() as conn:
        rows, total = run_list(
            conn,
            query,
            params=params,
            search=[activities.c.description],
            sortables=sortables,
            default_sort=("occurred_at", "desc"),
            tiebreak=activities.c.id,
        )
    return {"items": [shape(r) for r in rows], "total": total, "page": params.page, "page_size": params.page_size}


def get_activity(engine: Engine, activity_id: int) -> dict:
    with engine.connect() as conn:
        return _get(conn, activity_id)


def create_activity(engine: Engine, data: ActivityIn, by: str) -> dict:
    with engine.begin() as conn:
        _check_links(conn, data.contact_id, data.deal_id)
        new_id = insert_row(conn, activities, **data.model_dump(), **added(by))
        return _get(conn, new_id)


def update_activity(engine: Engine, activity_id: int, patch: ActivityPatch, by: str) -> dict:
    values = patch.model_dump(include=patch.model_fields_set)
    for required, message in (
        ("type", "Choose a type"),
        ("description", "Enter a description"),
        ("occurred_at", "Enter when it happened"),
    ):
        if required in values and values[required] is None:
            raise FieldErrors({required: message})
    with engine.begin() as conn:
        current = get_row(conn, activities, activity_id)
        merged = {**current, **values}
        _check_links(conn, merged["contact_id"], merged["deal_id"])
        if merged["follow_up_date"] is None:
            values["done"] = False  # done only makes sense for a follow-up
        if values:
            conn.execute(update(activities).where(activities.c.id == activity_id).values(**values, updated_by=by))
        return _get(conn, activity_id)
