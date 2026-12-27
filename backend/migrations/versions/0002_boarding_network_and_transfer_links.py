"""boarding network and transfer links"""
import json
from unicodedata import normalize
from uuid import NAMESPACE_URL, uuid5

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert


revision = '0002'
down_revision = '0001'
branch_labels = None
depends_on = None


def backfill_boarding_locations():
    connection = op.get_bind()
    revisions = sa.table('route_revisions', sa.column('id'), sa.column('status'),
                         sa.column('points', sa.JSON()), sa.column('updated_at', sa.DateTime(timezone=True)))
    locations = sa.table('boarding_locations', *(sa.column(name) for name in (
        'id', 'name', 'kind', 'latitude', 'longitude', 'road_side', 'landmark')),
        sa.column('created_at', sa.DateTime(timezone=True)), sa.column('updated_at', sa.DateTime(timezone=True)))
    links = sa.table('revision_boarding_points', sa.column('revision_id'), sa.column('point_index'), sa.column('location_id'))
    insert = pg_insert if connection.dialect.name == 'postgresql' else sqlite_insert
    approved = connection.execute(sa.select(revisions.c.id, revisions.c.points, revisions.c.updated_at)
                                  .where(revisions.c.status == 'approved').order_by(revisions.c.updated_at, revisions.c.id)).all()
    for revision_id, points, updated_at in approved:
        for index, point in enumerate(points):
            if point['kind'] == 'waypoint':
                continue
            # Frozen identity rule used when the boarding directory was introduced.
            name = ' '.join(normalize('NFKC', point['name']).casefold().split())
            identity = [name, point['kind'], round(point['latitude'] * 100_000), round(point['longitude'] * 100_000), point.get('road_side')]
            location_id = str(uuid5(NAMESPACE_URL, 'travide:boarding-point:' + json.dumps(identity, ensure_ascii=False)))
            connection.execute(insert(locations).values(id=location_id, name=point['name'], kind=point['kind'],
                latitude=point['latitude'], longitude=point['longitude'], road_side=point.get('road_side'),
                landmark=point.get('landmark', ''), created_at=updated_at, updated_at=updated_at)
                .on_conflict_do_nothing(index_elements=['id']))
            connection.execute(links.insert().values(revision_id=revision_id, point_index=index, location_id=location_id))


def upgrade():
    if op.get_context().as_sql:
        raise RuntimeError('Run this migration online so existing approved routes can be backfilled.')
    op.create_table('boarding_locations',
    sa.Column('id', sa.String(length=36), nullable=False),
    sa.Column('name', sa.String(length=120), nullable=False),
    sa.Column('kind', sa.String(length=16), nullable=False),
    sa.Column('latitude', sa.Float(), nullable=False),
    sa.Column('longitude', sa.Float(), nullable=False),
    sa.Column('road_side', sa.String(length=5), nullable=True),
    sa.Column('landmark', sa.String(length=200), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
    sa.CheckConstraint("kind IN ('terminal','designated_stop','roadside')", name='ck_boarding_location_kind'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_boarding_locations_coordinates', 'boarding_locations', ['latitude', 'longitude'], unique=False)
    op.create_table('transfer_links',
    sa.Column('id', sa.String(length=36), nullable=False),
    sa.Column('from_location_id', sa.String(length=36), nullable=False),
    sa.Column('to_location_id', sa.String(length=36), nullable=False),
    sa.Column('distance_m', sa.Integer(), nullable=False),
    sa.Column('duration_seconds', sa.Integer(), nullable=True),
    sa.Column('instructions', sa.String(length=400), nullable=False),
    sa.Column('verified_by', sa.String(length=36), nullable=False),
    sa.Column('version', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('archived_at', sa.DateTime(timezone=True), nullable=True),
    sa.CheckConstraint('distance_m BETWEEN 1 AND 2000', name='ck_transfer_walking_distance'),
    sa.CheckConstraint('from_location_id <> to_location_id', name='ck_transfer_distinct_locations'),
    sa.ForeignKeyConstraint(['from_location_id'], ['boarding_locations.id'], ),
    sa.ForeignKeyConstraint(['to_location_id'], ['boarding_locations.id'], ),
    sa.ForeignKeyConstraint(['verified_by'], ['accounts.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_transfer_links_from_location_id'), 'transfer_links', ['from_location_id'], unique=False)
    op.create_index(op.f('ix_transfer_links_to_location_id'), 'transfer_links', ['to_location_id'], unique=False)
    op.create_index('uq_transfer_links_active_direction', 'transfer_links', ['from_location_id', 'to_location_id'], unique=True, postgresql_where=sa.text('archived_at IS NULL'), sqlite_where=sa.text('archived_at IS NULL'))
    op.create_table('revision_boarding_points',
    sa.Column('revision_id', sa.String(length=36), nullable=False),
    sa.Column('point_index', sa.Integer(), nullable=False),
    sa.Column('location_id', sa.String(length=36), nullable=False),
    sa.ForeignKeyConstraint(['location_id'], ['boarding_locations.id'], ),
    sa.ForeignKeyConstraint(['revision_id'], ['route_revisions.id'], ),
    sa.PrimaryKeyConstraint('revision_id', 'point_index')
    )
    op.create_index(op.f('ix_revision_boarding_points_location_id'), 'revision_boarding_points', ['location_id'], unique=False)
    op.add_column('route_revisions', sa.Column('segment_fares', sa.JSON(), server_default=sa.text("'[]'"), nullable=False))
    if op.get_context().dialect.name == 'postgresql':
        op.execute("""
            ALTER TABLE boarding_locations ADD COLUMN location_point geography(Point, 4326)
            GENERATED ALWAYS AS (ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography) STORED
        """)
        op.execute('CREATE INDEX ix_boarding_locations_point ON boarding_locations USING gist (location_point)')
    backfill_boarding_locations()


def downgrade():
    op.drop_column('route_revisions', 'segment_fares')
    op.drop_index(op.f('ix_revision_boarding_points_location_id'), table_name='revision_boarding_points')
    op.drop_table('revision_boarding_points')
    op.drop_index('uq_transfer_links_active_direction', table_name='transfer_links', postgresql_where=sa.text('archived_at IS NULL'), sqlite_where=sa.text('archived_at IS NULL'))
    op.drop_index(op.f('ix_transfer_links_to_location_id'), table_name='transfer_links')
    op.drop_index(op.f('ix_transfer_links_from_location_id'), table_name='transfer_links')
    op.drop_table('transfer_links')
    op.drop_index('ix_boarding_locations_coordinates', table_name='boarding_locations')
    op.drop_table('boarding_locations')
