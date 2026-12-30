"""Permanent admin deletes, content versions, and idempotent creates."""

from alembic import op
import sqlalchemy as sa

revision = "0010"
down_revision = "0009"
branch_labels = None
depends_on = None

VERSIONED = (
    "accounts",
    "roles",
    "role_templates",
    "boarding_locations",
    "boarding_location_aliases",
    "sponsor_ads",
    "appearance_presets",
    "reports",
    "notification_events",
)


def upgrade():
    for name in VERSIONED:
        op.add_column(
            name, sa.Column("version", sa.Integer(), nullable=False, server_default="1")
        )
    for name in ("sponsor_ads", "appearance_presets"):
        op.add_column(name, sa.Column("published_at", sa.DateTime(timezone=True)))
        op.execute(
            sa.text(
                f"UPDATE {name} SET published_at=updated_at WHERE status='published'"
            )
        )
        op.execute(sa.text(f"UPDATE {name} SET status='draft' WHERE status='archived'"))
    op.execute(
        "UPDATE subscription_plans SET status='draft', chapa_enabled=false, version=version+1 WHERE status='archived'"
    )
    op.create_table(
        "admin_create_requests",
        sa.Column(
            "actor_id", sa.String(36), sa.ForeignKey("accounts.id"), primary_key=True
        ),
        sa.Column("resource", sa.String(32), primary_key=True),
        sa.Column("request_key", sa.String(36), primary_key=True),
        sa.Column("fingerprint", sa.String(64), nullable=False),
        sa.Column("target_id", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.execute(
        "INSERT INTO permissions (code) VALUES ('records.delete') ON CONFLICT (code) DO NOTHING"
    )
    op.execute(
        "INSERT INTO role_permissions (role_code, permission_code) SELECT code, 'records.delete' FROM roles WHERE code='admin' ON CONFLICT DO NOTHING"
    )
    op.execute("DELETE FROM role_permissions WHERE permission_code='routes.archive'")
    op.execute("DELETE FROM permissions WHERE code='routes.archive'")
    templates = sa.table(
        "role_templates", sa.column("id", sa.String), sa.column("permissions", sa.JSON)
    )
    for row in (
        op.get_bind().execute(sa.select(templates.c.id, templates.c.permissions)).all()
    ):
        if "routes.archive" in row.permissions:
            op.get_bind().execute(
                templates.update()
                .where(templates.c.id == row.id)
                .values(
                    permissions=[
                        item for item in row.permissions if item != "routes.archive"
                    ]
                )
            )


def downgrade():
    op.execute("DELETE FROM role_permissions WHERE permission_code='records.delete'")
    op.execute("DELETE FROM permissions WHERE code='records.delete'")
    op.drop_table("admin_create_requests")
    for name in ("sponsor_ads", "appearance_presets"):
        with op.batch_alter_table(name) as batch:
            batch.drop_column("published_at")
    for name in VERSIONED:
        with op.batch_alter_table(name) as batch:
            batch.drop_column("version")
