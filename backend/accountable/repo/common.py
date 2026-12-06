"""Small helpers shared by the repo modules."""

from sqlalchemy import Connection, Table, func, insert, select

from accountable.schemas import NotFound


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
