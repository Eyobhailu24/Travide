"""initial route review workflow"""
from alembic import op
import sqlalchemy as sa


revision = '0001'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    is_postgres = op.get_context().dialect.name == "postgresql"
    if is_postgres:
        op.execute("CREATE EXTENSION IF NOT EXISTS postgis")
    op.create_table('accounts',
    sa.Column('id', sa.String(length=36), nullable=False),
    sa.Column('email', sa.String(length=254), nullable=False),
    sa.Column('display_name', sa.String(length=120), nullable=False),
    sa.Column('password_hash', sa.String(length=512), nullable=False),
    sa.Column('active', sa.Boolean(), nullable=False),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('email')
    )
    op.create_table('permissions',
    sa.Column('code', sa.String(length=64), nullable=False),
    sa.PrimaryKeyConstraint('code')
    )
    op.create_table('roles',
    sa.Column('code', sa.String(length=64), nullable=False),
    sa.Column('label', sa.String(length=120), nullable=False),
    sa.PrimaryKeyConstraint('code')
    )
    op.create_table('account_roles',
    sa.Column('account_id', sa.String(length=36), nullable=False),
    sa.Column('role_code', sa.String(length=64), nullable=False),
    sa.ForeignKeyConstraint(['account_id'], ['accounts.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['role_code'], ['roles.code'], ),
    sa.PrimaryKeyConstraint('account_id', 'role_code')
    )
    op.create_table('account_sessions',
    sa.Column('token_digest', sa.String(length=64), nullable=False),
    sa.Column('account_id', sa.String(length=36), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['account_id'], ['accounts.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('token_digest')
    )
    op.create_index(op.f('ix_account_sessions_account_id'), 'account_sessions', ['account_id'], unique=False)
    op.create_index(op.f('ix_account_sessions_expires_at'), 'account_sessions', ['expires_at'], unique=False)
    op.create_table('audit_events',
    sa.Column('id', sa.String(length=36), nullable=False),
    sa.Column('actor_id', sa.String(length=36), nullable=False),
    sa.Column('action', sa.String(length=64), nullable=False),
    sa.Column('target_id', sa.String(length=36), nullable=False),
    sa.Column('details', sa.JSON(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['actor_id'], ['accounts.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_audit_events_actor_id'), 'audit_events', ['actor_id'], unique=False)
    op.create_index(op.f('ix_audit_events_target_id'), 'audit_events', ['target_id'], unique=False)
    op.create_table('role_permissions',
    sa.Column('role_code', sa.String(length=64), nullable=False),
    sa.Column('permission_code', sa.String(length=64), nullable=False),
    sa.ForeignKeyConstraint(['permission_code'], ['permissions.code'], ),
    sa.ForeignKeyConstraint(['role_code'], ['roles.code'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('role_code', 'permission_code')
    )
    op.create_table('terminal_photos',
    sa.Column('id', sa.String(length=36), nullable=False),
    sa.Column('owner_id', sa.String(length=36), nullable=False),
    sa.Column('storage_key', sa.String(length=120), nullable=False),
    sa.Column('size_bytes', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['owner_id'], ['accounts.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('storage_key')
    )
    op.create_index(op.f('ix_terminal_photos_owner_id'), 'terminal_photos', ['owner_id'], unique=False)
    op.create_table('transit_routes',
    sa.Column('id', sa.String(length=36), nullable=False),
    sa.Column('owner_id', sa.String(length=36), nullable=False),
    sa.Column('published_revision_id', sa.String(length=36), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('archived_at', sa.DateTime(timezone=True), nullable=True),
    sa.ForeignKeyConstraint(['owner_id'], ['accounts.id'], ),
    sa.ForeignKeyConstraint(['published_revision_id'], ['route_revisions.id'], name='fk_transit_routes_published_revision', use_alter=True),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_transit_routes_owner_id'), 'transit_routes', ['owner_id'], unique=False)
    op.create_index(op.f('ix_transit_routes_published_revision_id'), 'transit_routes', ['published_revision_id'], unique=False)
    op.create_table('route_revisions',
    sa.Column('id', sa.String(length=36), nullable=False),
    sa.Column('route_id', sa.String(length=36), nullable=False),
    sa.Column('author_id', sa.String(length=36), nullable=False),
    sa.Column('reviewer_id', sa.String(length=36), nullable=True),
    sa.Column('status', sa.String(length=24), nullable=False),
    sa.Column('version', sa.Integer(), nullable=False),
    sa.Column('transport_mode', sa.String(length=10), nullable=False),
    sa.Column('terminal_name', sa.String(length=120), nullable=False),
    sa.Column('destination_name', sa.String(length=120), nullable=False),
    sa.Column('subcity', sa.String(length=80), nullable=False),
    sa.Column('fare_min_minor', sa.Integer(), nullable=True),
    sa.Column('fare_max_minor', sa.Integer(), nullable=True),
    sa.Column('points', sa.JSON(), nullable=False),
    sa.Column('service_windows', sa.JSON(), nullable=False),
    sa.Column('notes', sa.Text(), nullable=False),
    sa.Column('photo_id', sa.String(length=36), nullable=True),
    sa.Column('review_note', sa.Text(), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('approved_at', sa.DateTime(timezone=True), nullable=True),
    sa.CheckConstraint("status IN ('draft','pending','changes_requested','approved','discarded')", name='ck_revision_status'),
    sa.CheckConstraint("transport_mode IN ('bus','minibus')", name='ck_revision_transport_mode'),
    sa.ForeignKeyConstraint(['author_id'], ['accounts.id'], ),
    sa.ForeignKeyConstraint(['photo_id'], ['terminal_photos.id'], ),
    sa.ForeignKeyConstraint(['reviewer_id'], ['accounts.id'], ),
    sa.ForeignKeyConstraint(['route_id'], ['transit_routes.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_route_revisions_author_id'), 'route_revisions', ['author_id'], unique=False)
    op.create_index(op.f('ix_route_revisions_route_id'), 'route_revisions', ['route_id'], unique=False)
    op.create_index('ix_route_revisions_status_updated', 'route_revisions', ['status', 'updated_at', 'id'], unique=False)
    op.create_index('uq_route_revisions_open', 'route_revisions', ['route_id'], unique=True, postgresql_where=sa.text("status IN ('draft','pending','changes_requested')"), sqlite_where=sa.text("status IN ('draft','pending','changes_requested')"))
    if is_postgres:
        op.create_foreign_key("fk_transit_routes_published_revision", "transit_routes", "route_revisions",
                              ["published_revision_id"], ["id"])
        op.execute("""
            ALTER TABLE route_revisions ADD COLUMN terminal_location geography(Point, 4326)
            GENERATED ALWAYS AS (
                ST_SetSRID(ST_MakePoint(
                    (points->0->>'longitude')::double precision,
                    (points->0->>'latitude')::double precision
                ), 4326)::geography
            ) STORED
        """)
        op.execute("CREATE INDEX ix_route_revisions_terminal_location ON route_revisions USING gist (terminal_location)")


def downgrade():
    if op.get_context().dialect.name == "postgresql":
        op.drop_constraint("fk_transit_routes_published_revision", "transit_routes", type_="foreignkey")
    else:
        op.execute("UPDATE transit_routes SET published_revision_id = NULL")
    op.drop_index('uq_route_revisions_open', table_name='route_revisions', postgresql_where=sa.text("status IN ('draft','pending','changes_requested')"), sqlite_where=sa.text("status IN ('draft','pending','changes_requested')"))
    op.drop_index('ix_route_revisions_status_updated', table_name='route_revisions')
    op.drop_index(op.f('ix_route_revisions_route_id'), table_name='route_revisions')
    op.drop_index(op.f('ix_route_revisions_author_id'), table_name='route_revisions')
    op.drop_table('route_revisions')
    op.drop_index(op.f('ix_transit_routes_published_revision_id'), table_name='transit_routes')
    op.drop_index(op.f('ix_transit_routes_owner_id'), table_name='transit_routes')
    op.drop_table('transit_routes')
    op.drop_index(op.f('ix_terminal_photos_owner_id'), table_name='terminal_photos')
    op.drop_table('terminal_photos')
    op.drop_table('role_permissions')
    op.drop_index(op.f('ix_audit_events_target_id'), table_name='audit_events')
    op.drop_index(op.f('ix_audit_events_actor_id'), table_name='audit_events')
    op.drop_table('audit_events')
    op.drop_index(op.f('ix_account_sessions_expires_at'), table_name='account_sessions')
    op.drop_index(op.f('ix_account_sessions_account_id'), table_name='account_sessions')
    op.drop_table('account_sessions')
    op.drop_table('account_roles')
    op.drop_table('roles')
    op.drop_table('permissions')
    op.drop_table('accounts')
