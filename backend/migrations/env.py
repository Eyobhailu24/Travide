from alembic import context

from app.core.database import Base, engine, url
from app.modules.access import models as access_models
from app.modules.access import admin_models
from app.modules.admin_operations import models as operation_models
from app.modules.accounts import models as account_models
from app.modules.accounts import profile_models
from app.modules.audit import models as audit_models
from app.modules.boarding_locations import (
    models as boarding_models,
    terminal_models,
    transfer_models,
)
from app.modules.media import models as media_models
from app.modules.transit_routes import models as transit_models
from app.modules.content import models as content_models
from app.modules.reviews import models as review_models
from app.modules.subscriptions import models as subscription_models
from app.modules.notifications import models as notification_models


def include_object(_object, name, object_type, reflected, compare_to):
    # SQLAlchemy models do not own the PostGIS extension or its generated projection.
    unmanaged = {
        ("column", "terminal_location"),
        ("index", "ix_route_revisions_terminal_location"),
        ("column", "location_point"),
        ("index", "ix_boarding_locations_point"),
        ("table", "spatial_ref_sys"),
    }
    return not (reflected and compare_to is None and (object_type, name) in unmanaged)


if context.is_offline_mode():
    context.configure(url=url, target_metadata=Base.metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()
else:
    with engine.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=Base.metadata,
            include_object=include_object,
        )
        with context.begin_transaction():
            context.run_migrations()
