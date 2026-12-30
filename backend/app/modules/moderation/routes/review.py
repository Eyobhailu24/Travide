from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Query
from typing import Annotated
from app.modules.admin_operations.resources import delete_route

from app.api.dependencies import Db
from app.core.pagination import SortOrder
from app.modules.moderation.services.review import approve_revision, request_changes
from app.modules.audit.service import record_event
from app.modules.transit_routes.models import RouteRevision
from app.modules.transit_routes.repository import (
    get_revision,
    get_route,
    list_revisions,
)
from app.modules.transit_routes.services.revisions import change_revision
from app.modules.transit_routes.routes.dependencies import (
    Deleter,
    PageCursor,
    PageLimit,
    Reviewer,
    SearchTerm,
)
from app.modules.transit_routes.schemas import (
    Mode,
    Page,
    PublicRoute,
    RevisionView,
    ReviewInput,
    VersionInput,
)

router = APIRouter(prefix="/admin", tags=["Route moderation"])


@router.get("/route-revisions", response_model=Page[RevisionView])
def list_queue(
    db: Db,
    _actor: Reviewer,
    limit: PageLimit = 25,
    cursor: PageCursor = None,
    sort: SortOrder = "-updated_at",
    mode: Mode | None = None,
    q: SearchTerm = None,
    status: Literal["pending", "approved", "changes_requested"] = "pending",
):
    return list_revisions(
        db,
        scope="review",
        limit=limit,
        cursor=cursor,
        sort=sort,
        mode=mode,
        status=status,
        q=q,
    )


@router.get(
    "/route-revisions/{revision_id}/published-baseline",
    response_model=PublicRoute | None,
)
def published_baseline(revision_id: UUID, db: Db, actor: Reviewer):
    proposed = get_revision(db, str(revision_id), actor)
    route = get_route(db, proposed.route_id)
    if not route.published_revision_id or route.published_revision_id == proposed.id:
        return None
    return db.get(RouteRevision, route.published_revision_id)


@router.post("/route-revisions/{revision_id}/approve", response_model=RevisionView)
def approve(revision_id: UUID, body: VersionInput, db: Db, actor: Reviewer):
    return approve_revision(db, actor, str(revision_id), body.version)


@router.post(
    "/route-revisions/{revision_id}/request-changes", response_model=RevisionView
)
def return_for_changes(revision_id: UUID, body: ReviewInput, db: Db, actor: Reviewer):
    return request_changes(db, actor, str(revision_id), body.version, body.note)


@router.post("/route-revisions/{revision_id}/reject", response_model=RevisionView)
def reject(revision_id: UUID, body: ReviewInput, db: Db, actor: Reviewer):
    revision = get_revision(db, str(revision_id), actor)
    change_revision(
        db,
        revision,
        body.version,
        ("pending",),
        status="discarded",
        reviewer_id=actor.account.id,
        review_note=body.note,
    )
    record_event(db, actor.account.id, "route.rejected", revision.id)
    db.commit()
    db.refresh(revision)
    return revision


@router.delete("/routes/{route_id}", status_code=204)
def remove_route(
    route_id: UUID,
    db: Db,
    actor: Deleter,
    revision_id: UUID | None = None,
    version: Annotated[int | None, Query(ge=1)] = None,
):
    delete_route(db, actor, str(route_id), revision_id, version)
