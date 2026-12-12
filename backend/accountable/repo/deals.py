"""Deals: create, read, update and move, applying the stage rules from `stages.py`."""

from datetime import date

from sqlalchemy import Connection, Engine, case, insert, select, update

from accountable import positions
from accountable.db import contacts, deals, organizations, stage_changes, utcnow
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
from accountable.repo.contacts import check_organization
from accountable.schemas import DealIn, DealMove, DealPatch, FieldErrors, to_json
from accountable.stages import CLOSED_STAGES, STAGES, StageChange, change_stage, enter_stage, is_late

contact_alias = contacts.alias("main_contact")


def base_query():
    return select(
        *record_columns(deals),
        *people_columns(),
        organizations.c.name.label("organization_name"),
        contact_alias.c.name.label("contact_name"),
    ).select_from(
        join_people(
            deals.outerjoin(organizations, organizations.c.id == deals.c.organization_id).outerjoin(
                contact_alias, contact_alias.c.id == deals.c.contact_id
            ),
            deals,
        )
    )


def shape(row, today: date) -> dict:
    data = to_json(row)
    data["organization"] = ref(data.pop("organization_id"), data.pop("organization_name"))
    data["contact"] = ref(data.pop("contact_id"), data.pop("contact_name"))
    data["late"] = is_late(row["stage"], row["close_date"], today)
    return shape_people(data)


def list_deals(engine: Engine, params: ListParams, today: date) -> dict:
    stage_order = case({stage: i for i, stage in enumerate(STAGES)}, value=deals.c.stage)
    sortables = {
        "name": text(deals.c.name),
        "organization": text(organizations.c.name),
        "contact": text(contact_alias.c.name),
        "stage": plain(stage_order),
        "value": plain(deals.c.value),
        "probability": plain(deals.c.probability),
        "close_date": plain(deals.c.close_date),
    }
    search = [deals.c.search_name, organizations.c.search_name, contact_alias.c.search_name]
    with engine.connect() as conn:
        rows, total = run_list(
            conn,
            base_query(),
            params=params,
            search=search,
            sortables=sortables,
            default_sort=("close_date", "asc"),
            tiebreak=deals.c.id,
        )
    return {
        "items": [shape(r, today) for r in rows],
        "total": total,
        "page": params.page,
        "page_size": params.page_size,
    }


def _get(conn: Connection, deal_id: int, today: date) -> dict:
    row = conn.execute(base_query().where(deals.c.id == deal_id)).mappings().first()
    if row is None:
        get_row(conn, deals, deal_id)  # raises NotFound
    return shape(row, today)


def get_deal(engine: Engine, deal_id: int, today: date) -> dict:
    with engine.connect() as conn:
        return _get(conn, deal_id, today)


def _check_contact(conn: Connection, contact_id: int | None) -> None:
    if contact_id is None:
        return
    if not conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first():
        raise FieldErrors({"contact_id": "Choose a contact from the list"})


def _column(conn: Connection, stage: str, without: int | None = None) -> list[tuple[int, int]]:
    query = select(deals.c.id, deals.c.position).where(deals.c.stage == stage)
    if without is not None:
        query = query.where(deals.c.id != without)
    return [(r.id, r.position) for r in conn.execute(query.order_by(deals.c.position, deals.c.id))]


def _top_position(conn: Connection, stage: str, without: int | None = None) -> int:
    query = select(deals.c.position).where(deals.c.stage == stage)
    if without is not None:
        query = query.where(deals.c.id != without)
    first = conn.execute(query.order_by(deals.c.position).limit(1)).scalar()
    return positions.position_above(first)


def _record_stage_change(conn: Connection, deal_id: int, change: StageChange, by: str) -> None:
    """Stores the change in the deal's history, and makes the main contact a customer on a win:
    a change to the contact, by the person who won the deal."""
    conn.execute(
        insert(stage_changes).values(
            deal_id=deal_id, from_stage=change.from_stage, to_stage=change.to_stage, changed_at=utcnow()
        )
    )
    if change.new_customer_id is not None:
        conn.execute(
            update(contacts).where(contacts.c.id == change.new_customer_id).values(status="customer", updated_by=by)
        )


def create_deal(engine: Engine, data: DealIn, today: date, by: str) -> dict:
    given = data.model_fields_set
    with engine.begin() as conn:
        check_organization(conn, data.organization_id)
        _check_contact(conn, data.contact_id)
        change = enter_stage(
            from_stage=None,
            to_stage=data.stage,
            close_date=data.close_date,
            contact_id=data.contact_id,
            today=today,
        )
        probability = data.probability if "probability" in given else change.probability
        # A close date given is kept. None in Won or Lost becomes today, so a closed deal is never
        # left without one and always counts in the dashboard's figures.
        close_date = data.close_date if data.close_date is not None else change.close_date
        new_id = insert_row(
            conn,
            deals,
            name=data.name,
            organization_id=data.organization_id,
            contact_id=data.contact_id,
            stage=data.stage,
            value=data.value,
            probability=probability,
            close_date=close_date,
            position=_top_position(conn, data.stage),
            **added(by),
        )
        _record_stage_change(conn, new_id, change, by)
        return _get(conn, new_id, today)


def update_deal(engine: Engine, deal_id: int, patch: DealPatch, today: date, by: str) -> dict:
    """Saves an edit. A new stage applies the stage rules, but a probability or close date
    given in the same edit wins, so the form can change either before saving."""
    values = patch.model_dump(include=patch.model_fields_set)
    messages = {
        "name": "Enter a name",
        "stage": "Choose a stage",
        "value": "Enter a value",
        "probability": "Enter a probability",
    }
    for required, message in messages.items():
        if required in values and values[required] is None:
            raise FieldErrors({required: message})
    with engine.begin() as conn:
        current = get_row(conn, deals, deal_id, lock=True)
        if "organization_id" in values:
            check_organization(conn, values["organization_id"])
        if "contact_id" in values:
            _check_contact(conn, values["contact_id"])
        contact_id = values.get("contact_id", current["contact_id"])
        new_stage = values.get("stage", current["stage"])
        change = change_stage(
            from_stage=current["stage"],
            to_stage=new_stage,
            close_date=values.get("close_date", current["close_date"]),
            contact_id=contact_id,
            today=today,
        )
        if change is not None:
            if "probability" not in values:
                values["probability"] = change.probability
            # Moving to Won or Lost with no close date sets it to today, as on the pipeline.
            if "close_date" not in values or (values["close_date"] is None and change.to_stage in CLOSED_STAGES):
                values["close_date"] = change.close_date
            values["position"] = _top_position(conn, new_stage, without=deal_id)
        if values:
            conn.execute(
                update(deals)
                .where(deals.c.id == deal_id)
                .values(**values, **search_updates(deals, values), updated_by=by)
            )
        if change is not None:
            _record_stage_change(conn, deal_id, change, by)
        return _get(conn, deal_id, today)


def move_deal(engine: Engine, deal_id: int, move: DealMove, today: date, by: str) -> dict:
    """Moves a card on the pipeline: to another stage, and to just below `after_id`
    (the top of the column when it's None)."""
    with engine.begin() as conn:
        current = get_row(conn, deals, deal_id, lock=True)
        if move.after_id == deal_id:
            raise FieldErrors({"after_id": "A card can't go below itself"})
        column = _column(conn, move.stage, without=deal_id)
        position, renumbered = positions.place(column, move.after_id)
        for other_id, other_position in renumbered:
            conn.execute(update(deals).where(deals.c.id == other_id).values(position=other_position))
        values: dict = {"position": position, "updated_by": by}
        change = change_stage(
            from_stage=current["stage"],
            to_stage=move.stage,
            close_date=current["close_date"],
            contact_id=current["contact_id"],
            today=today,
        )
        if change is not None:
            values.update(stage=change.to_stage, probability=change.probability, close_date=change.close_date)
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
        if change is not None:
            _record_stage_change(conn, deal_id, change, by)
        return _get(conn, deal_id, today)
