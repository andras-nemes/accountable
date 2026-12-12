"""Small helpers shared by the repo modules."""

from sqlalchemy import Connection, FromClause, Table, func, insert, select

from accountable.db import users
from accountable.schemas import NotFound

# Who added a record and who last changed it, joined in by name.
added_by = users.alias("added_by")
changed_by = users.alias("changed_by")


def get_row(conn: Connection, table: Table, record_id: int, message: str | None = None):
    row = conn.execute(select(table).where(table.c.id == record_id)).mappings().first()
    if row is None:
        raise NotFound(message) if message else NotFound()
    return row


def insert_row(conn: Connection, table: Table, **values) -> int:
    """Adds a row and returns its new id."""
    return conn.execute(insert(table).values(**values).returning(table.c.id)).scalar_one()


def count(conn: Connection, table: Table, *where) -> int:
    return conn.execute(select(func.count()).select_from(table).where(*where)).scalar_one()


def ref(record_id, name):
    return {"id": record_id, "name": name} if record_id is not None else None


def people_columns() -> tuple:
    return added_by.c.name.label("created_by_name"), changed_by.c.name.label("updated_by_name")


def join_people(source: FromClause, table: Table) -> FromClause:
    return source.outerjoin(added_by, added_by.c.id == table.c.created_by).outerjoin(
        changed_by, changed_by.c.id == table.c.updated_by
    )


def shape_people(data: dict) -> dict:
    """Turns the ids and names of who added and last changed a record into {id, name}."""
    data["created_by"] = ref(data.get("created_by"), data.pop("created_by_name", None))
    data["updated_by"] = ref(data.get("updated_by"), data.pop("updated_by_name", None))
    return data


def added(by: str) -> dict:
    """The columns for a new record: its adder is its last changer."""
    return {"created_by": by, "updated_by": by}
