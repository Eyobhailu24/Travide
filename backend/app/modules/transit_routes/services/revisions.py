from uuid import uuid4

from pydantic import ValidationError
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.dependencies import Actor
from app.core.database import utc_now
from app.core.problems import Problem
from app.modules.audit.service import record_event
from app.modules.media.models import TerminalPhoto
from app.modules.transit_routes.models import RouteRevision, TransitRoute
from app.modules.transit_routes.repository import get_revision, get_route
from app.modules.transit_routes.schemas import RouteDraft, RoutePatch

EDITABLE = ("draft", "changes_requested")


def ensure_photo(db: Session, draft: RouteDraft, actor: Actor, previous_photo_id: str | None = None) -> None:
    if not draft.photo_id or str(draft.photo_id) == previous_photo_id:
        return
    photo = db.get(TerminalPhoto, str(draft.photo_id))
    if not photo or photo.owner_id != actor.account.id:
        raise Problem(422, "invalid_photo", "Choose a photo uploaded from your account.")


def open_revision(db: Session, actor: Actor, draft: RouteDraft, route_id: str | None = None) -> RouteRevision:
    route = get_route(db, route_id) if route_id else None
    if route and route.owner_id != actor.account.id and "routes.review" not in actor.permissions:
        raise Problem(403, "permission_denied", "You can't edit this route.")
    published = db.get(RouteRevision, route.published_revision_id) if route and route.published_revision_id else None
    ensure_photo(db, draft, actor, published.photo_id if published else None)
    if route is None:
        route = TransitRoute(id=str(uuid4()), owner_id=actor.account.id)
        db.add(route)
        db.flush()
    revision = RouteRevision(id=str(uuid4()), route_id=route.id, author_id=actor.account.id,
                             **draft.model_dump(mode="json"))
    db.add(revision)
    record_event(db, actor.account.id, "route.draft_created", revision.id, route_id=route.id)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise Problem(409, "route_has_open_revision", "Finish the open revision before creating another.") from None
    return revision


def owned_revision(db: Session, actor: Actor, revision_id: str) -> RouteRevision:
    revision = get_revision(db, revision_id, actor)
    if revision.author_id != actor.account.id:
        raise Problem(403, "permission_denied", "Only the author can change this submission.")
    get_route(db, revision.route_id)
    return revision


def change_revision(db: Session, revision: RouteRevision, version: int, allowed: tuple[str, ...], **changes) -> None:
    statement = (update(RouteRevision)
                 .where(RouteRevision.id == revision.id, RouteRevision.version == version,
                        RouteRevision.status.in_(allowed))
                 .values(version=version + 1, updated_at=utc_now(), **changes))
    if db.execute(statement).rowcount != 1:
        raise Problem(409, "revision_conflict", "This submission changed. Refresh and try again.")


def edit_revision(db: Session, actor: Actor, revision_id: str, patch: RoutePatch) -> RouteRevision:
    revision = owned_revision(db, actor, revision_id)
    original = RouteDraft.model_validate(revision, from_attributes=True).model_dump(mode="json")
    updates = patch.model_dump(mode="json", exclude_unset=True, exclude={"version"})
    try:
        draft = RouteDraft.model_validate(original | updates)
    except ValidationError as error:
        message = error.errors(include_input=False, include_url=False)[0]["msg"]
        raise Problem(422, "invalid_route", message.removeprefix("Value error, ")) from None
    ensure_photo(db, draft, actor, revision.photo_id)
    change_revision(db, revision, patch.version, EDITABLE, **draft.model_dump(mode="json"))
    record_event(db, actor.account.id, "route.draft_updated", revision.id)
    db.commit()
    db.refresh(revision)
    return revision


def submit_revision(db: Session, actor: Actor, revision_id: str, version: int) -> RouteRevision:
    revision = owned_revision(db, actor, revision_id)
    if not revision.photo_id:
        raise Problem(422, "terminal_photo_required", "Add a clear terminal photo before submitting.")
    change_revision(db, revision, version, EDITABLE, status="pending", review_note=None)
    record_event(db, actor.account.id, "route.submitted", revision.id)
    db.commit()
    db.refresh(revision)
    return revision


def discard_revision(db: Session, actor: Actor, revision_id: str, version: int) -> None:
    revision = owned_revision(db, actor, revision_id)
    change_revision(db, revision, version, EDITABLE, status="discarded")
    record_event(db, actor.account.id, "route.draft_discarded", revision.id)
    db.commit()
