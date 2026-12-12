"""The migrations: a new database gets the tables the code describes, a file made before
migrations is brought up to date with its rows kept, and only an empty database counts as new."""

from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import Column, MetaData, String, Table, insert, inspect, select

from accountable.db import _alembic_config, dispose_engine, get_engine, metadata, migrate, organizations, users, utcnow


def test_a_new_database_gets_the_tables_the_code_describes(test_db):
    engine = get_engine(test_db)
    assert migrate(engine) is True
    with engine.connect() as conn:
        differences = compare_metadata(MigrationContext.configure(conn), metadata)
    assert differences == []
    assert migrate(engine) is False  # nothing new the second time
    dispose_engine(test_db)


def test_a_database_made_before_migrations_is_brought_up_to_date(test_db):
    engine = get_engine(test_db)
    # The tables as they were before migrations, with no migration history, and one record.
    with engine.connect() as conn:
        command.upgrade(_alembic_config(conn), "0001")
        Table("alembic_version", MetaData(), Column("version_num", String(32))).drop(conn)
        conn.execute(insert(organizations).values(name="Kestrel Logistics", created_at=utcnow(), updated_at=utcnow()))
        conn.commit()

    assert migrate(engine) is False  # it had tables, so it isn't new
    with engine.connect() as conn:
        org = conn.execute(select(organizations)).mappings().one()
        priya = conn.execute(select(users)).mappings().one()
    assert org["name"] == "Kestrel Logistics"
    assert org["created_by"] == org["updated_by"] == "local-priya"
    assert priya["name"] == "Priya Shah"
    assert "alembic_version" in inspect(engine).get_table_names()
    dispose_engine(test_db)
