from uuid import UUID

from fastapi import APIRouter, Response

from app.api.dependencies import Db
from app.core.pagination import SortOrder
from app.core.problems import Problem
from app.integrations.r2.storage import read_photo
from app.modules.media.models import TerminalPhoto
from app.modules.transit_routes.repository import get_public_revision, list_revisions
from app.modules.transit_routes.routes.dependencies import PageCursor, PageLimit, Reader, SearchTerm
from app.modules.transit_routes.schemas import Mode, Page, PublicRoute

router = APIRouter(prefix="/routes", tags=["Published routes"])


@router.get("", response_model=Page[PublicRoute])
def list_routes(db: Db, _actor: Reader, limit: PageLimit = 25, cursor: PageCursor = None,
                sort: SortOrder = "-updated_at", mode: Mode | None = None, q: SearchTerm = None):
    return list_revisions(db, scope="published", limit=limit, cursor=cursor, sort=sort, mode=mode, status=None, q=q)


@router.get("/{route_id}", response_model=PublicRoute)
def read_route(route_id: UUID, db: Db, _actor: Reader):
    return get_public_revision(db, str(route_id))


@router.get("/{route_id}/photo", response_class=Response)
def read_route_photo(route_id: UUID, db: Db, _actor: Reader):
    revision = get_public_revision(db, str(route_id))
    photo = db.get(TerminalPhoto, revision.photo_id) if revision.photo_id else None
    if not photo:
        raise Problem(404, "photo_not_found", "Photo not found.")
    return Response(read_photo(photo.storage_key), media_type="image/jpeg", headers={
        "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    })
