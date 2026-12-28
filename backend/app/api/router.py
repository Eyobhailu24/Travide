from app.modules.access.routes.admin import router as administration
from app.modules.accounts.routes.profile import router as profiles
from app.modules.accounts.routes.session_management import router as session_management
from app.modules.accounts.routes.sessions import router as sessions
from app.modules.accounts.routes.social import router as social
from app.modules.admin_tables.routes import router as admin_tables
from app.modules.boarding_locations.routes.admin import router as location_admin
from app.modules.boarding_locations.routes.directory import router as locations
from app.modules.boarding_locations.routes.terminals import router as terminal_admin
from app.modules.boarding_locations.routes.transfers import router as transfers
from app.modules.content.routes import router as content
from app.modules.coverage.routes import router as coverage
from app.modules.journey_search.routes.search import router as journeys
from app.modules.media.routes.photos import router as photos
from app.modules.moderation.routes.review import router as moderation
from app.modules.notifications.routes.admin import router as notification_admin
from app.modules.notifications.routes.passengers import router as notifications
from app.modules.places.routes import router as places
from app.modules.reviews.routes import router as reviews
from app.modules.subscriptions.routes import router as billing
from app.modules.subscriptions.checkout_routes import router as checkout
from app.modules.subscriptions.plan_routes import router as pricing_plans
from app.modules.transit_routes.routes.drafts import router as submissions
from app.modules.transit_routes.routes.published import router as published
from fastapi import APIRouter

router = APIRouter(prefix="/api/v1")
router.include_router(sessions)
router.include_router(photos)
router.include_router(submissions)
router.include_router(moderation)
router.include_router(published)
router.include_router(locations)
router.include_router(transfers)
router.include_router(journeys)
router.include_router(profiles)
router.include_router(social)
router.include_router(administration)
router.include_router(content)
router.include_router(places)
router.include_router(reviews)
router.include_router(billing)
router.include_router(location_admin)
router.include_router(terminal_admin)
router.include_router(coverage)

router.include_router(admin_tables)

router.include_router(session_management)

router.include_router(notifications)
router.include_router(notification_admin)

router.include_router(pricing_plans)
router.include_router(checkout)
