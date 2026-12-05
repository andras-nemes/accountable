"""Short lists of names for the pickers in forms: organizations, contacts and deals."""

from fastapi import APIRouter
from sqlalchemy import func, select

from accountable.db import contacts, deals, organizations
from accountable.routers.deps import Db

router = APIRouter(prefix="/options", tags=["options"])

TABLES = {"organizations": organizations, "contacts": contacts, "deals": deals}


@router.get("/{kind}")
def options(db: Db, kind: str):
    from accountable.schemas import NotFound

    table = TABLES.get(kind)
    if table is None:
        raise NotFound("There's no list of that kind")
    with db.connect() as conn:
        rows = conn.execute(select(table.c.id, table.c.name).order_by(func.lower(table.c.name), table.c.id))
        return [{"id": r.id, "name": r.name} for r in rows]
