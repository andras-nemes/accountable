"""The five tables as they were before migrations: organizations, contacts, deals, activities and
stage changes. Written out in full, so later changes to `db.metadata` never change this step."""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def _timestamps() -> list[sa.Column]:
    return [
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    ]


def upgrade() -> None:
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("website", sa.String(2000)),
        sa.Column("industry", sa.String(100)),
        sa.Column("notes", sa.Text()),
        *_timestamps(),
    )
    op.create_index("ix_organizations_name", "organizations", ["name"])

    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("email", sa.String(320)),
        sa.Column("phone", sa.String(50)),
        sa.Column("job_title", sa.String(100)),
        sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="SET NULL")),
        sa.Column("status", sa.String(20), nullable=False),
        *_timestamps(),
        sa.CheckConstraint("status IN ('lead', 'qualified', 'customer')", name="ck_contacts_status"),
    )
    op.create_index("ix_contacts_name", "contacts", ["name"])
    op.create_index("ix_contacts_email", "contacts", ["email"])
    op.create_index("ix_contacts_organization_id", "contacts", ["organization_id"])
    op.create_index("ix_contacts_status", "contacts", ["status"])

    op.create_table(
        "deals",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="SET NULL")),
        sa.Column("contact_id", sa.Integer(), sa.ForeignKey("contacts.id", ondelete="SET NULL")),
        sa.Column("stage", sa.String(20), nullable=False),
        sa.Column("value", sa.BigInteger(), nullable=False),
        sa.Column("probability", sa.Integer(), nullable=False),
        sa.Column("close_date", sa.Date()),
        sa.Column("position", sa.BigInteger(), nullable=False),
        *_timestamps(),
        sa.CheckConstraint(
            "stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')", name="ck_deals_stage"
        ),
        sa.CheckConstraint("value >= 0 AND value <= 100000000", name="ck_deals_value"),
        sa.CheckConstraint("probability >= 0 AND probability <= 100", name="ck_deals_probability"),
    )
    op.create_index("ix_deals_stage_position", "deals", ["stage", "position"])
    op.create_index("ix_deals_organization_id", "deals", ["organization_id"])
    op.create_index("ix_deals_contact_id", "deals", ["contact_id"])
    op.create_index("ix_deals_close_date", "deals", ["close_date"])
    op.create_index("ix_deals_name", "deals", ["name"])

    op.create_table(
        "activities",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("type", sa.String(10), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("occurred_at", sa.DateTime(), nullable=False),
        sa.Column("contact_id", sa.Integer(), sa.ForeignKey("contacts.id", ondelete="CASCADE")),
        sa.Column("deal_id", sa.Integer(), sa.ForeignKey("deals.id", ondelete="CASCADE")),
        sa.Column("follow_up_date", sa.Date()),
        sa.Column("done", sa.Boolean(), nullable=False),
        *_timestamps(),
        sa.CheckConstraint("type IN ('note', 'call', 'email')", name="ck_activities_type"),
        sa.CheckConstraint("contact_id IS NOT NULL OR deal_id IS NOT NULL", name="ck_activities_contact_or_deal"),
    )
    op.create_index("ix_activities_contact_id", "activities", ["contact_id"])
    op.create_index("ix_activities_deal_id", "activities", ["deal_id"])
    op.create_index("ix_activities_follow_up", "activities", ["done", "follow_up_date"])
    op.create_index("ix_activities_occurred_at", "activities", ["occurred_at"])

    op.create_table(
        "stage_changes",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("deal_id", sa.Integer(), sa.ForeignKey("deals.id", ondelete="CASCADE"), nullable=False),
        sa.Column("from_stage", sa.String(20)),
        sa.Column("to_stage", sa.String(20), nullable=False),
        sa.Column("changed_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_stage_changes_deal_id", "stage_changes", ["deal_id"])
    op.create_index("ix_stage_changes_changed_at", "stage_changes", ["changed_at"])


def downgrade() -> None:
    for table in ("stage_changes", "activities", "deals", "contacts", "organizations"):
        op.drop_table(table)
