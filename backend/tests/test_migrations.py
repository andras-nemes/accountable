"""The migrations: a new database gets the tables the code describes, a file made before
migrations is brought up to date with its rows kept, and only an empty database counts as new."""

from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import Column, DateTime, MetaData, String, Table, column, insert, inspect, select, table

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
        legacy = table("organizations", column("name"), column("created_at", DateTime), column("updated_at", DateTime))
        conn.execute(insert(legacy).values(name="Kestrel Logistics", created_at=utcnow(), updated_at=utcnow()))
        conn.commit()

    assert migrate(engine) is False  # it had tables, so it isn't new
    with engine.connect() as conn:
        org = conn.execute(select(organizations)).mappings().one()
        priya = conn.execute(select(users)).mappings().one()
    assert org["name"] == "Kestrel Logistics"
    assert org["created_by"] == org["updated_by"] == "local-priya"
    assert org["search_name"] == "kestrel logistics"
    assert priya["name"] == "Priya Shah"
    assert "alembic_version" in inspect(engine).get_table_names()
    dispose_engine(test_db)


def test_an_existing_empty_local_database_isnt_seeded(test_db):
    from accountable.main import prepare_database

    engine = get_engine(test_db)
    with engine.begin() as conn:
        command.upgrade(_alembic_config(conn), "0001")
        Table("alembic_version", MetaData(), Column("version_num", String(32))).drop(conn)

    assert prepare_database() is False
    with engine.connect() as conn:
        assert conn.execute(select(organizations.c.id)).first() is None
    dispose_engine(test_db)
