"""Pricing plan catalog and resumable, idempotent Chapa checkout."""

import sqlalchemy as sa
from alembic import op

revision = "0009"
down_revision = "0008"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table("subscription_plans") as batch:
        batch.add_column(
            sa.Column(
                "name", sa.String(80), nullable=False, server_default="Monthly pass"
            )
        )
        batch.add_column(sa.Column("name_am", sa.String(80)))
        batch.add_column(sa.Column("name_om", sa.String(80)))
        batch.add_column(
            sa.Column("status", sa.String(12), nullable=False, server_default="draft")
        )
        batch.add_column(
            sa.Column(
                "is_default", sa.Boolean(), nullable=False, server_default=sa.false()
            )
        )
        batch.add_column(
            sa.Column(
                "chapa_enabled", sa.Boolean(), nullable=False, server_default=sa.true()
            )
        )
        batch.add_column(
            sa.Column("version", sa.Integer(), nullable=False, server_default="1")
        )
        batch.add_column(
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                nullable=False,
                server_default=sa.func.now(),
            )
        )
    op.execute(
        "INSERT INTO subscription_plans (id, default_minor, updated_at) VALUES ('monthly', 10000, CURRENT_TIMESTAMP) ON CONFLICT (id) DO NOTHING"
    )
    op.execute(
        "UPDATE subscription_plans SET status='published', is_default=true WHERE id='monthly'"
    )
    with op.batch_alter_table("subscriptions") as batch:
        batch.add_column(sa.Column("plan_id", sa.String(20)))
        batch.add_column(sa.Column("plan_version", sa.Integer()))
        batch.add_column(sa.Column("checkout_key", sa.String(36)))
        batch.add_column(sa.Column("checkout_url", sa.String(1024)))
        batch.create_foreign_key(
            "fk_subscription_plan", "subscription_plans", ["plan_id"], ["id"]
        )
        batch.create_unique_constraint(
            "uq_account_checkout_key", ["account_id", "checkout_key"]
        )
    op.execute(
        "UPDATE subscriptions SET plan_id='monthly', plan_version=1 WHERE provider='chapa'"
    )
    op.create_index(
        "uq_published_default_plan",
        "subscription_plans",
        ["is_default"],
        unique=True,
        postgresql_where=sa.text("is_default=true"),
        sqlite_where=sa.text("is_default=1"),
    )


def downgrade():
    op.drop_index("uq_published_default_plan", table_name="subscription_plans")
    with op.batch_alter_table("subscriptions") as batch:
        batch.drop_constraint("uq_account_checkout_key", type_="unique")
        batch.drop_constraint("fk_subscription_plan", type_="foreignkey")
        for name in ("checkout_url", "checkout_key", "plan_version", "plan_id"):
            batch.drop_column(name)
    with op.batch_alter_table("subscription_plans") as batch:
        for name in (
            "created_at",
            "version",
            "chapa_enabled",
            "is_default",
            "status",
            "name_om",
            "name_am",
            "name",
        ):
            batch.drop_column(name)
