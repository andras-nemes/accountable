"""Contacts: create, read, update, with the table's search, sort, paging and status filter."""

from datetime import date

from sqlalchemy import Connection, Engine, case, select, update

from accountable.db import contacts, deals, organizations
from accountable.listing import ListParams, plain, run_list, text
from accountable.repo.common import (
    added,
    get_row,
    insert_row,
    join_people,
    people_columns,
    record_columns,
    ref,
    search_updates,
    shape_people,
)
from accountable.schemas import ContactIn, ContactPatch, FieldErrors, to_json
from accountable.stages import is_late

STATUSES = ("lead", "qualified", "customer")


def check_organization(conn: Connection, organization_id: int | None) -> None:
    if organization_id is None:
        return
    found = conn.execute(select(organizations.c.id).where(organizations.c.id == organization_id)).first()
    if not found:
        raise FieldErrors({"organization_id": "Choose an organization from the list"})


def _base_query():
    return select(
        *record_columns(contacts),
        *people_columns(),
        organizations.c.name.label("organization_name"),
    ).select_from(
        join_people(contacts.outerjoin(organizations, organizations.c.id == contacts.c.organization_id), contacts)
    )


def _shape(row) -> dict:
    data = to_json(row)
    data["organization"] = ref(data.pop("organization_id"), data.pop("organization_name"))
    return shape_people(data)


def list_contacts(engine: Engine, params: ListParams, status: str | None = None) -> dict:
    query = _base_query()
    if status:
        if status not in STATUSES:
            raise FieldErrors({"status": "Choose a status"})
        query = query.where(contacts.c.status == status)
    status_order = case({status: i for i, status in enumerate(STATUSES)}, value=contacts.c.status, else_=99)
    sortables = {
        "name": text(contacts.c.name),
        "organization": text(organizations.c.name),
        "job_title": text(contacts.c.job_title),
        "email": text(contacts.c.email),
        "phone": text(contacts.c.phone),
        "status": plain(status_order),
    }
    search = [contacts.c.search_name, contacts.c.search_email, contacts.c.search_job_title, organizations.c.search_name]
    with engine.connect() as conn:
        rows, total = run_list(
            conn,
            query,
            params=params,
            search=search,
            sortables=sortables,
            default_sort=("name", "asc"),
            tiebreak=contacts.c.id,
        )
    return {"items": [_shape(r) for r in rows], "total": total, "page": params.page, "page_size": params.page_size}


def get_contact(engine: Engine, contact_id: int, today: date) -> dict:
    with engine.connect() as conn:
        contact = _get(conn, contact_id)
        deal_rows = conn.execute(
            select(deals.c.id, deals.c.name, deals.c.stage, deals.c.value, deals.c.probability, deals.c.close_date)
            .where(deals.c.contact_id == contact_id)
            .order_by(deals.c.close_date.is_(None), deals.c.close_date, deals.c.id)
        ).mappings()
        contact["deals"] = [{**to_json(r), "late": is_late(r["stage"], r["close_date"], today)} for r in deal_rows]
    return contact


def _get(conn: Connection, contact_id: int) -> dict:
    row = conn.execute(_base_query().where(contacts.c.id == contact_id)).mappings().first()
    if row is None:
        get_row(conn, contacts, contact_id)
    return _shape(row)


def create_contact(engine: Engine, data: ContactIn, by: str) -> dict:
    with engine.begin() as conn:
        check_organization(conn, data.organization_id)
        new_id = insert_row(conn, contacts, **data.model_dump(), **added(by))
        return _get(conn, new_id)


def update_contact(engine: Engine, contact_id: int, patch: ContactPatch, by: str) -> dict:
    values = patch.model_dump(include=patch.model_fields_set)
    with engine.begin() as conn:
        get_row(conn, contacts, contact_id)
        if "organization_id" in values:
            check_organization(conn, values["organization_id"])
        if values:
            conn.execute(
                update(contacts)
                .where(contacts.c.id == contact_id)
                .values(**values, **search_updates(contacts, values), updated_by=by)
            )
        return _get(conn, contact_id)
