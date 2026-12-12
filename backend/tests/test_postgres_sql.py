"""The SQL runs on Postgres too, though the tests stay on SQLite: every statement the app runs in a
day's use is compiled for Postgres, and the migrations' Postgres SQL is read without a server."""

import io
from datetime import date

import pytest
from alembic import command
from sqlalchemy import event
from sqlalchemy.dialects import postgresql
from sqlalchemy.sql import ClauseElement

from accountable.db import _alembic_config
from accountable.seed.sample import load_sample

TODAY = date(2026, 12, 5)


@pytest.fixture
def statements(engine, client):
    """Every statement run while the sample data is used through the API."""
    load_sample(engine, TODAY)
    seen: list[ClauseElement] = []

    @event.listens_for(engine, "before_execute")
    def remember(_conn, clause, _multiparams, _params, _options):
        if isinstance(clause, ClauseElement):
            seen.append(clause)

    day = f"today={TODAY.isoformat()}"
    for path in (
        "/api/organizations?q=ha&sort=open_value&order=desc",
        "/api/contacts?status=customer&sort=organization",
        f"/api/deals?{day}&sort=close_date",
        "/api/activities",
        f"/api/organizations/1?{day}",
        f"/api/contacts/1?{day}",
        f"/api/deals/1?{day}",
        "/api/contacts/1/timeline",
        "/api/deals/1/timeline",
        f"/api/pipeline?{day}",
        f"/api/dashboard?{day}",
        "/api/options/contacts",
        "/api/organizations/1/delete-impact",
        "/api/me",
    ):
        assert client.get(path).status_code == 200, path
    org = client.post("/api/organizations", json={"name": "Halden Foods"}).json()
    client.patch(f"/api/organizations/{org['id']}", json={"industry": "Food"})
    deal = client.post(f"/api/deals?{day}", json={"name": "Cold store", "stage": "new", "value": 900}).json()
    client.post(f"/api/deals/{deal['id']}/move?{day}", json={"stage": "won", "after_id": None})
    client.delete(f"/api/deals/{deal['id']}")
    event.remove(engine, "before_execute", remember)
    return seen


def test_every_statement_compiles_for_postgres(statements):
    assert len(statements) > 30
    compiled = [str(clause.compile(dialect=postgresql.dialect())) for clause in statements]
    for sql in compiled:
        assert "strftime" not in sql.lower(), sql
    # A deal's row is locked while its stage is read and changed, so two moves can't cross.
    assert any(sql.startswith("SELECT deals.") and sql.rstrip().endswith("FOR UPDATE") for sql in compiled)


def migration_sql(dialect: str) -> str:
    output = io.StringIO()
    config = _alembic_config(None)
    config.attributes.update(dialect=dialect, output=output)
    command.upgrade(config, "head", sql=True)
    return output.getvalue()


def test_postgres_gets_row_level_security_on_every_table():
    sql = migration_sql("postgresql")
    assert "CREATE TABLE users" in sql
    for table in ("users", "organizations", "contacts", "deals", "activities", "stage_changes", "alembic_version"):
        assert f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY" in sql, table
