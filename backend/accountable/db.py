"""The database: the engine, the five tables and their indexes, in SQLAlchemy Core."""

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
)

from accountable.config import db_path

metadata = MetaData()


def utcnow() -> datetime:
    """Now in UTC, without tzinfo, as the database stores it."""
    return datetime.now(UTC).replace(tzinfo=None, microsecond=0)


def _timestamps() -> list[Column]:
    return [
        Column("created_at", DateTime, nullable=False, default=utcnow),
        Column("updated_at", DateTime, nullable=False, default=utcnow, onupdate=utcnow),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", String(2000)),
    Column("industry", String(100)),
    Column("notes", Text),
    *_timestamps(),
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
    *_timestamps(),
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
    *_timestamps(),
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
    CheckConstraint("type IN ('note', 'call', 'email')", name="ck_activities_type"),
    CheckConstraint(
        "contact_id IS NOT NULL OR deal_id IS NOT NULL", name="ck_activities_contact_or_deal"
    ),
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


def _make_engine(path: Path) -> Engine:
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

    return engine


_engines: dict[Path, Engine] = {}


def get_engine(path: Path | None = None) -> Engine:
    """The engine for the configured database, made once per file."""
    path = (path or db_path()).resolve()
    if path not in _engines:
        _engines[path] = _make_engine(path)
    return _engines[path]


def dispose_engine(path: Path | None = None) -> None:
    path = (path or db_path()).resolve()
    engine = _engines.pop(path, None)
    if engine is not None:
        engine.dispose()


def create_all(engine: Engine) -> None:
    metadata.create_all(engine)


def drop_all(engine: Engine) -> None:
    metadata.drop_all(engine)
