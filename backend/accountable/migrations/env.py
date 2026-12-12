"""Alembic's entry point. `db.migrate()` passes in the connection to migrate, so there's no
alembic.ini and no database address here. Offline, the migrations print their SQL for a dialect
instead (`test_postgres_sql.py` reads Postgres's that way)."""

from alembic import context

from accountable.db import metadata

config = context.config

if context.is_offline_mode():
    context.configure(
        dialect_name=config.attributes.get("dialect", "postgresql"),
        as_sql=True,
        output_buffer=config.attributes.get("output"),
        target_metadata=metadata,
    )
else:
    context.configure(connection=config.attributes["connection"], target_metadata=metadata, render_as_batch=True)

with context.begin_transaction():
    context.run_migrations()
