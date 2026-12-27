from uuid import UUID

from fastapi import APIRouter, Response
from sqlalchemy import select

from app.api.dependencies import Db
from app.core.pagination import PageQuery, SortOrder, paginate
from app.core.problems import Problem
from app.integrations.r2.storage import read_photo
from app.modules.boarding_locations.models import BoardingLocation, RevisionBoardingPoint
from app.modules.boarding_locations.repository import filter_location_names, published_locations
from app.modules.boarding_locations.schemas import LocationKind, LocationView
from app.modules.boarding_locations.terminal_models import TerminalListing, TerminalRevision
from app.modules.boarding_locations.terminal_repository import latest_approved_terminal
from app.modules.media.models import TerminalPhoto
from app.modules.transit_routes.models import RouteRevision, TransitRoute
from app.modules.transit_routes.routes.dependencies import PageCursor, PageLimit, Reader, SearchTerm
from app.modules.transit_routes.schemas import Page

router = APIRouter(prefix="/boarding-locations", tags=["Boarding locations"])


@router.get("", response_model=Page[LocationView])
def list_locations(db: Db, _actor: Reader, limit: PageLimit = 25, cursor: PageCursor = None,
                   sort: SortOrder = "-created_at", kind: LocationKind | None = None, q: SearchTerm = None):
    statement = published_locations()
    if kind:
        statement = statement.where(BoardingLocation.kind == kind)
    term = q.strip() if q else ""
    if term:
        statement = filter_location_names(statement, term)
    items, next_cursor, has_more = paginate(db, statement, BoardingLocation, PageQuery(limit, cursor, sort, f"locations:{kind}:{term}"))
    return {"items": items, "next_cursor": next_cursor, "has_more": has_more}


@router.get("/{location_id}", response_model=LocationView)
def read_location(location_id: UUID, db: Db, _actor: Reader):
    location = db.scalar(published_locations().where(BoardingLocation.id == str(location_id)))
    if not location:
        raise Problem(404, "boarding_location_not_found", "Boarding location not found.")
    return location


@router.get("/{location_id}/photo", response_class=Response)
def published_location_photo(location_id: UUID, db: Db, actor: Reader):
    location = read_location(location_id, db, actor)
    photo_id = db.scalar(select(TerminalRevision.photo_id).join(TerminalListing)
        .where(TerminalListing.location_id == location.id, TerminalListing.archived_at.is_(None),
               TerminalRevision.id == latest_approved_terminal())
        .order_by(TerminalRevision.updated_at.desc(), TerminalRevision.id.desc()).limit(1))
    if not photo_id:
        photo_id = db.scalar(select(RouteRevision.photo_id).join(TransitRoute, TransitRoute.published_revision_id == RouteRevision.id)
            .join(RevisionBoardingPoint, RevisionBoardingPoint.revision_id == RouteRevision.id)
            .where(TransitRoute.archived_at.is_(None), RevisionBoardingPoint.location_id == location.id,
                   RevisionBoardingPoint.point_index == 0, RouteRevision.photo_id.is_not(None))
            .order_by(RouteRevision.updated_at.desc(), RouteRevision.id.desc()).limit(1))
    photo = db.get(TerminalPhoto, photo_id) if photo_id else None
    if not photo:
        raise Problem(404, "photo_not_found", "Published terminal photo not found.")
    return Response(read_photo(photo.storage_key), media_type="image/jpeg", headers={
        "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    })
