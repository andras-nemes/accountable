"""The database: the engine, the tables and their indexes, in SQLAlchemy Core.

The same code runs on the local SQLite file (`npm run dev`, the tests) and on Supabase's Postgres
(`npm start`, Render). The migrations in `migrations/` make and change the tables; `metadata` here
is the description the code uses, and a test keeps the two in step.
"""

from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    Engine,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    event,
    inspect,
    select,
)

from accountable.config import database_url, db_path

metadata = MetaData()


def utcnow() -> datetime:
    """Now in UTC, without tzinfo, as the database stores it."""
    return datetime.now(UTC).replace(tzinfo=None, microsecond=0)


def _timestamps() -> list[Column]:
    return [
        Column("created_at", DateTime, nullable=False, default=utcnow),
        Column("updated_at", DateTime, nullable=False, default=utcnow, onupdate=utcnow),
    ]


def _people() -> list[Column]:
    """Who added the record and who last changed it."""
    return [
        Column("created_by", String(64), ForeignKey("users.id"), nullable=False),
        Column("updated_by", String(64), ForeignKey("users.id"), nullable=False),
    ]


def _search_default(field: str):
    def normalized(context):
        value = context.get_current_parameters().get(field)
        return value.casefold() if value is not None else None

    return normalized


def _search_columns(*fields: str) -> list[Column]:
    return [
        Column(f"search_{field}", Text, default=_search_default(field), info={"search_field": field})
        for field in fields
    ]


users = Table(
    "users",
    metadata,
    Column("id", String(64), primary_key=True),  # Supabase's user id, or a made-up teammate's
    Column("email", String(320), nullable=False),
    Column("name", String(200), nullable=False),
    Column("identity_issued_at", BigInteger),
    *_timestamps(),
)


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", String(2000)),
    Column("industry", String(100)),
    Column("notes", Text),
    *_search_columns("name", "website", "industry"),
    *_timestamps(),
    *_people(),
    Index("ix_organizations_name", "name"),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("email", String(320)),
    Column("phone", String(50)),
    Column("job_title", String(100)),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("status", String(20), nullable=False, default="lead"),
    *_search_columns("name", "email", "job_title"),
    *_timestamps(),
    *_people(),
    CheckConstraint("status IN ('lead', 'qualified', 'customer')", name="ck_contacts_status"),
    Index("ix_contacts_name", "name"),
    Index("ix_contacts_email", "email"),
    Index("ix_contacts_organization_id", "organization_id"),
    Index("ix_contacts_status", "status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL")),
    Column("stage", String(20), nullable=False),
    Column("value", BigInteger, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    Column("position", BigInteger, nullable=False, default=0),
    *_search_columns("name"),
    *_timestamps(),
    *_people(),
    CheckConstraint(
        "stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')",
        name="ck_deals_stage",
    ),
    CheckConstraint("value >= 0 AND value <= 100000000", name="ck_deals_value"),
    CheckConstraint("probability >= 0 AND probability <= 100", name="ck_deals_probability"),
    Index("ix_deals_stage_position", "stage", "position"),
    Index("ix_deals_organization_id", "organization_id"),
    Index("ix_deals_contact_id", "contact_id"),
    Index("ix_deals_close_date", "close_date"),
    Index("ix_deals_name", "name"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(10), nullable=False),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE")),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE")),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    *_timestamps(),
    *_people(),
    CheckConstraint("type IN ('note', 'call', 'email')", name="ck_activities_type"),
    CheckConstraint("contact_id IS NOT NULL OR deal_id IS NOT NULL", name="ck_activities_contact_or_deal"),
    Index("ix_activities_contact_id", "contact_id"),
    Index("ix_activities_deal_id", "deal_id"),
    Index("ix_activities_follow_up", "done", "follow_up_date"),
    Index("ix_activities_occurred_at", "occurred_at"),
)

stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), nullable=False),
    Column("from_stage", String(20)),
    Column("to_stage", String(20), nullable=False),
    Column("changed_at", DateTime, nullable=False, default=utcnow),
    Index("ix_stage_changes_deal_id", "deal_id"),
    Index("ix_stage_changes_changed_at", "changed_at"),
)


def _sqlite_lower(value):
    """SQLite's own lower() changes only A to Z. Use Unicode lowercase for text sorting."""
    return value.lower() if isinstance(value, str) else value


def _make_sqlite_engine(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path.as_posix()}")

    @event.listens_for(engine, "connect")
    def _on_connect(dbapi_connection, _record) -> None:
        # Connection settings for SQLite: enforce foreign keys and use the write-ahead log.
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA synchronous=NORMAL")
        cursor.close()
        dbapi_connection.create_function("lower", 1, _sqlite_lower, deterministic=True)

    return engine


def postgres_url(url: str) -> str:
    """Supabase's connection string, for SQLAlchemy's psycopg driver."""
    for scheme in ("postgresql://", "postgres://"):
        if url.startswith(scheme):
            return "postgresql+psycopg://" + url[len(scheme) :]
    return url


def _make_postgres_engine(url: str) -> Engine:
    # Supabase's session pooler allows few connections, and Render's service sleeps, so a small
    # pool that checks a connection still works before using it.
    return create_engine(postgres_url(url), pool_size=5, max_overflow=0, pool_pre_ping=True)


_engines: dict[str, Engine] = {}


def _key(path: Path | None) -> str:
    if path is None and database_url():
        return "postgres"
    return str((path or db_path()).resolve())


def get_engine(path: Path | None = None) -> Engine:
    """The engine for the configured database, made once: Postgres when `DATABASE_URL` is set,
    otherwise the SQLite file (or the one given)."""
    key = _key(path)
    if key not in _engines:
        url = database_url()
        _engines[key] = _make_postgres_engine(url) if key == "postgres" and url else _make_sqlite_engine(Path(key))
    return _engines[key]


def dispose_engine(path: Path | None = None) -> None:
    engine = _engines.pop(_key(path), None)
    if engine is not None:
        engine.dispose()


def is_sqlite(engine: Engine) -> bool:
    return engine.dialect.name == "sqlite"


MIGRATIONS = Path(__file__).resolve().parent / "migrations"
BASELINE = "0001"


def _alembic_config(connection):
    from alembic.config import Config

    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS))
    config.attributes["connection"] = connection
    return config


def migrate(engine: Engine) -> bool:
    """Runs the migrations not yet run. Returns True when the database was new (no tables at all),
    so the caller can load the sample data. A database made before migrations, with the tables but
    no migration history, is marked as at the baseline first."""
    from alembic import command

    with engine.connect() as conn:
        sqlite = is_sqlite(engine)
        if sqlite:
            # SQLite changes a table by copying it. With foreign keys on, dropping the old copy
            # would empty the columns that point at it, so they're off while migrating.
            conn.exec_driver_sql("PRAGMA foreign_keys=OFF")
        try:
            if sqlite:
                # Include SQLite DDL in the transaction, so an interrupted migration can retry.
                conn.exec_driver_sql("BEGIN IMMEDIATE")
            tables = set(inspect(conn).get_table_names())
            config = _alembic_config(conn)
            legacy = sqlite and "organizations" in tables and "alembic_version" not in tables
            if legacy:
                command.stamp(config, BASELINE)
            command.upgrade(config, "head")
            if legacy and conn.scalar(select(users.c.id).limit(1)) is None:
                # An existing local database can have no records by choice. Mark it initialized.
                from accountable.seed.teammates import add_teammates

                add_teammates(conn)
            conn.commit()
        finally:
            if sqlite:
                conn.rollback()
                conn.exec_driver_sql("PRAGMA foreign_keys=ON")
    return not tables


def drop_everything(engine: Engine) -> None:
    """Empties the database completely, migration history included, for `npm run seed`."""
    metadata.drop_all(engine)
    version = Table("alembic_version", MetaData(), Column("version_num", String(32)))
    version.drop(engine, checkfirst=True)
