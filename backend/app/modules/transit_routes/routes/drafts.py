from uuid import UUID

from fastapi import APIRouter, Query

from app.api.dependencies import CurrentActor, Db
from app.core.pagination import SortOrder
from app.modules.transit_routes.repository import get_revision, list_revisions
from app.modules.transit_routes.routes.dependencies import PageCursor, PageLimit, SearchTerm, Submitter
from app.modules.transit_routes.schemas import Mode, Page, RevisionStatus, RevisionView, RouteDraft, RoutePatch, VersionInput
from app.modules.transit_routes.services.revisions import discard_revision, edit_revision, open_revision, submit_revision

router = APIRouter(tags=["Route submissions"])


@router.post("/routes", status_code=201, response_model=RevisionView)
def create_route(draft: RouteDraft, db: Db, actor: Submitter):
    return open_revision(db, actor, draft)


@router.post("/routes/{route_id}/revisions", status_code=201, response_model=RevisionView)
def create_revision(route_id: UUID, draft: RouteDraft, db: Db, actor: Submitter):
    return open_revision(db, actor, draft, str(route_id))


@router.get("/route-revisions", response_model=Page[RevisionView])
def list_my_revisions(db: Db, actor: Submitter, limit: PageLimit = 25, cursor: PageCursor = None,
                      sort: SortOrder = "-updated_at", mode: Mode | None = None,
                      status: RevisionStatus | None = None, q: SearchTerm = None):
    return list_revisions(db, scope="mine", owner_id=actor.account.id, limit=limit, cursor=cursor,
                          sort=sort, mode=mode, status=status, q=q)


@router.get("/route-revisions/{revision_id}", response_model=RevisionView)
def read_revision(revision_id: UUID, db: Db, actor: CurrentActor):
    return get_revision(db, str(revision_id), actor)


@router.patch("/route-revisions/{revision_id}", response_model=RevisionView)
def update_revision(revision_id: UUID, patch: RoutePatch, db: Db, actor: Submitter):
    return edit_revision(db, actor, str(revision_id), patch)


@router.delete("/route-revisions/{revision_id}", status_code=204)
def delete_revision(revision_id: UUID, db: Db, actor: Submitter, version: int = Query(ge=1)):
    discard_revision(db, actor, str(revision_id), version)


@router.post("/route-revisions/{revision_id}/submit", response_model=RevisionView)
def submit(revision_id: UUID, body: VersionInput, db: Db, actor: Submitter):
    return submit_revision(db, actor, str(revision_id), body.version)
