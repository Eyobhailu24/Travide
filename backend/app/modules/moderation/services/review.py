from app.api.dependencies import Actor
from app.core.database import utc_now
from app.core.problems import Problem
from app.modules.audit.service import record_event
from app.modules.boarding_locations.services.project_revision import (
    project_approved_points,
)
from app.modules.notifications.services.events import enqueue_event, route_approved
from app.modules.transit_routes.models import RouteRevision, TransitRoute
from app.modules.transit_routes.repository import get_revision, get_route
from app.modules.transit_routes.services.revisions import change_revision
from sqlalchemy import update
from sqlalchemy.orm import Session


def approve_revision(
    db: Session, actor: Actor, revision_id: str, version: int
) -> RouteRevision:
    revision = get_revision(db, revision_id, actor)
    at = utc_now()
    change_revision(
        db,
        revision,
        version,
        ("pending",),
        status="approved",
        reviewer_id=actor.account.id,
        approved_at=at,
    )
    published = db.execute(
        update(TransitRoute)
        .where(TransitRoute.id == revision.route_id, TransitRoute.archived_at.is_(None))
        .values(published_revision_id=revision.id, updated_at=at)
    )
    if published.rowcount != 1:
        raise Problem(409, "route_archived", "This route was archived during review.")
    project_approved_points(db, revision)
    route_approved(db, revision)
    record_event(
        db, actor.account.id, "route.approved", revision.id, route_id=revision.route_id
    )
    db.commit()
    db.refresh(revision)
    return revision


def request_changes(
    db: Session, actor: Actor, revision_id: str, version: int, note: str
) -> RouteRevision:
    revision = get_revision(db, revision_id, actor)
    get_route(db, revision.route_id)
    change_revision(
        db,
        revision,
        version,
        ("pending",),
        status="changes_requested",
        reviewer_id=actor.account.id,
        review_note=note,
    )
    record_event(db, actor.account.id, "route.changes_requested", revision.id)
    db.commit()
    db.refresh(revision)
    return revision


def archive_route(db: Session, actor: Actor, route_id: str) -> None:
    route = get_route(db, route_id)
    at = utc_now()
    result = db.execute(
        update(TransitRoute)
        .where(TransitRoute.id == route_id, TransitRoute.archived_at.is_(None))
        .values(archived_at=at, updated_at=at)
    )
    if result.rowcount != 1:
        raise Problem(404, "route_not_found", "Route not found.")
    if route.published_revision_id:
        enqueue_event(
            db,
            key=f"route.archived:{route_id}",
            title="Route unavailable",
            title_om="Daandiin hin argamu",
            body_om="Daandiin maxxanfame tokko haqameera. Imala dura filannoowwan ammaa ilaali.",
            title_am="መስመሩ አይገኝም",
            body="A published route has been withdrawn. Check current alternatives before travelling.",
            body_am="የታተመ መስመር ተሰርዟል። ከመጓዝዎ በፊት ሌሎች መስመሮችን ይመልከቱ።",
            target_id=route_id,
        )
    record_event(db, actor.account.id, "route.archived", route_id)
    db.commit()
