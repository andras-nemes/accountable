"""Keep the same Unicode search values on both databases, and track identity claim freshness."""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

SEARCH_FIELDS = {
    "organizations": ("name", "website", "industry"),
    "contacts": ("name", "email", "job_title"),
    "deals": ("name",),
}


def backfill(table_name: str, fields: tuple[str, ...]) -> None:
    table = sa.table(
        table_name,
        sa.column("id"),
        *(sa.column(field) for field in fields),
        *(sa.column(f"search_{field}") for field in fields),
    )
    conn = op.get_bind()
    rows = conn.execute(sa.select(table.c.id, *(table.c[field] for field in fields))).mappings().all()
    if rows:
        conn.execute(
            table.update().where(table.c.id == sa.bindparam("record_id")),
            [
                {
                    "record_id": row["id"],
                    **{
                        f"search_{field}": row[field].casefold() if row[field] is not None else None for field in fields
                    },
                }
                for row in rows
            ],
        )


def upgrade() -> None:
    op.add_column("users", sa.Column("identity_issued_at", sa.BigInteger()))
    for table, fields in SEARCH_FIELDS.items():
        for field in fields:
            op.add_column(table, sa.Column(f"search_{field}", sa.Text()))
        if not op.get_context().as_sql:
            backfill(table, fields)


def downgrade() -> None:
    for table, fields in SEARCH_FIELDS.items():
        for field in fields:
            op.drop_column(table, f"search_{field}")
    op.drop_column("users", "identity_issued_at")
