"""Organizations: create, read, update, with counts and totals for the table."""

from datetime import date

from sqlalchemy import Connection, Engine, func, select, update

from accountable.db import contacts, deals, organizations
from accountable.listing import ListParams, plain, run_list, text
from accountable.repo.common import (
    added,
    get_row,
    insert_row,
    join_people,
    people_columns,
    record_columns,
    search_updates,
    shape_people,
)
from accountable.schemas import OrganizationIn, OrganizationPatch, to_json
from accountable.stages import OPEN_STAGES, is_late


def _list_query():
    contact_counts = (
        select(contacts.c.organization_id, func.count().label("n")).group_by(contacts.c.organization_id).subquery()
    )
    open_deals = (
        select(deals.c.organization_id, func.count().label("n"), func.sum(deals.c.value).label("v"))
        .where(deals.c.stage.in_(OPEN_STAGES))
        .group_by(deals.c.organization_id)
        .subquery()
    )
    contacts_n = func.coalesce(contact_counts.c.n, 0)
    open_n = func.coalesce(open_deals.c.n, 0)
    open_v = func.coalesce(open_deals.c.v, 0)
    query = select(
        *record_columns(organizations),
        *people_columns(),
        contacts_n.label("contacts"),
        open_n.label("open_deals"),
        open_v.label("open_value"),
    ).select_from(
        join_people(
            organizations.outerjoin(contact_counts, contact_counts.c.organization_id == organizations.c.id).outerjoin(
                open_deals, open_deals.c.organization_id == organizations.c.id
            ),
            organizations,
        )
    )
    sortables = {
        "name": text(organizations.c.name),
        "industry": text(organizations.c.industry),
        "website": text(organizations.c.website),
        "contacts": plain(contacts_n),
        "open_deals": plain(open_n),
        "open_value": plain(open_v),
    }
    search = [organizations.c.search_name, organizations.c.search_industry, organizations.c.search_website]
    return query, sortables, search


def list_organizations(engine: Engine, params: ListParams) -> dict:
    query, sortables, search = _list_query()
    with engine.connect() as conn:
        rows, total = run_list(
            conn,
            query,
            params=params,
            search=search,
            sortables=sortables,
            default_sort=("name", "asc"),
            tiebreak=organizations.c.id,
        )
    items = [shape_people(to_json(r)) for r in rows]
    return {"items": items, "total": total, "page": params.page, "page_size": params.page_size}


def _get(conn: Connection, organization_id: int) -> dict:
    query = select(*record_columns(organizations), *people_columns()).select_from(
        join_people(organizations, organizations)
    )
    row = conn.execute(query.where(organizations.c.id == organization_id)).mappings().first()
    if row is None:
        get_row(conn, organizations, organization_id)  # raises NotFound
    return shape_people(to_json(row))


def get_organization(engine: Engine, organization_id: int, today: date) -> dict:
    with engine.connect() as conn:
        org = _get(conn, organization_id)
        org["contacts"] = [
            to_json(r)
            for r in conn.execute(
                select(contacts.c.id, contacts.c.name, contacts.c.job_title, contacts.c.email, contacts.c.status)
                .where(contacts.c.organization_id == organization_id)
                .order_by(func.lower(contacts.c.name), contacts.c.id)
            ).mappings()
        ]
        deal_rows = conn.execute(
            select(deals.c.id, deals.c.name, deals.c.stage, deals.c.value, deals.c.probability, deals.c.close_date)
            .where(deals.c.organization_id == organization_id)
            .order_by(deals.c.close_date.is_(None), deals.c.close_date, deals.c.id)
        ).mappings()
        org["deals"] = [{**to_json(r), "late": is_late(r["stage"], r["close_date"], today)} for r in deal_rows]
    return org


def create_organization(engine: Engine, data: OrganizationIn, by: str) -> dict:
    with engine.begin() as conn:
        new_id = insert_row(conn, organizations, **data.model_dump(), **added(by))
        return _get(conn, new_id)


def update_organization(engine: Engine, organization_id: int, patch: OrganizationPatch, by: str) -> dict:
    values = patch.model_dump(include=patch.model_fields_set)
    with engine.begin() as conn:
        get_row(conn, organizations, organization_id)
        if values:
            conn.execute(
                update(organizations)
                .where(organizations.c.id == organization_id)
                .values(**values, **search_updates(organizations, values), updated_by=by)
            )
        return _get(conn, organization_id)
