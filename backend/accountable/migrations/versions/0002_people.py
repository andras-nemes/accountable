"""People: the users table, and who added and last changed each organization, contact, deal and
activity. On Postgres, row-level security on every table, so Supabase's Data API serves none of
them to anyone holding the publishable key.

A local database file made before this change already has records but no one who added them:
they're given to Priya Shah, the first made-up teammate. Supabase's database is always new here.
"""

from datetime import UTC, datetime

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

RECORD_TABLES = ("organizations", "contacts", "deals", "activities")
EARLIER_DATA_BY = {"id": "local-priya", "email": "priya.shah@example.com", "name": "Priya Shah"}


def _has_rows(table: str) -> bool:
    if op.get_context().as_sql:  # printing the SQL only, with no database to look in
        return False
    query = sa.select(sa.literal(1)).select_from(sa.table(table)).limit(1)
    return op.get_bind().execute(query).first() is not None


def upgrade() -> None:
    users = op.create_table(
        "users",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("email", sa.String(320), nullable=False),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    earlier = [table for table in RECORD_TABLES if _has_rows(table)]
    if earlier:
        now = datetime.now(UTC).replace(tzinfo=None, microsecond=0)
        op.bulk_insert(users, [{**EARLIER_DATA_BY, "created_at": now, "updated_at": now}])

    for table in RECORD_TABLES:
        with op.batch_alter_table(table) as batch:
            for column in ("created_by", "updated_by"):
                batch.add_column(sa.Column(column, sa.String(64), nullable=True))
                batch.create_foreign_key(f"fk_{table}_{column}_users", "users", [column], ["id"])
        if table in earlier:
            record = sa.table(table, sa.column("created_by"), sa.column("updated_by"))
            op.execute(sa.update(record).values(created_by=EARLIER_DATA_BY["id"], updated_by=EARLIER_DATA_BY["id"]))
        with op.batch_alter_table(table) as batch:
            for column in ("created_by", "updated_by"):
                batch.alter_column(column, existing_type=sa.String(64), nullable=False)

    if op.get_context().dialect.name == "postgresql":
        for table in ("users", *RECORD_TABLES, "stage_changes", "alembic_version"):
            op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    for table in RECORD_TABLES:
        with op.batch_alter_table(table) as batch:
            for column in ("created_by", "updated_by"):
                batch.drop_constraint(f"fk_{table}_{column}_users", type_="foreignkey")
                batch.drop_column(column)
    op.drop_table("users")
