from uuid import UUID, uuid4

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select

from app.api.dependencies import Db
from app.core.database import utc_now
from app.core.pagination import PageQuery, SortOrder, paginate
from app.core.problems import Problem
from app.modules.audit.service import record_event
from app.modules.boarding_locations.models import BoardingLocation, LocationAlias
from app.modules.boarding_locations.repository import filter_location_names, published_locations
from app.modules.transit_routes.routes.dependencies import PageCursor, PageLimit, Reviewer, SearchTerm

router = APIRouter(prefix="/admin/boarding-locations", tags=["Boarding directory administration"])


class AliasInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(min_length=2, max_length=120)


@router.get("")
def directory(db: Db, _actor: Reviewer, limit: PageLimit = 25, cursor: PageCursor = None, sort: SortOrder = "-updated_at", q: SearchTerm = None):
    statement = published_locations()
    if q:
        statement = filter_location_names(statement, q.strip())
    rows, next_cursor, has_more = paginate(db, statement, BoardingLocation, PageQuery(limit, cursor, sort, f"staff-directory:{q}"))
    return {"items": rows, "next_cursor": next_cursor, "has_more": has_more}


@router.get("/{location_id}/aliases")
def aliases(location_id: UUID, db: Db, _actor: Reviewer, limit: PageLimit = 25, cursor: PageCursor = None, sort: SortOrder = "-updated_at"):
    query = select(LocationAlias).where(LocationAlias.location_id == str(location_id))
    rows, next_cursor, has_more = paginate(db, query, LocationAlias, PageQuery(limit, cursor, sort, f"aliases:{location_id}"))
    return {"items": rows, "next_cursor": next_cursor, "has_more": has_more}


@router.post("/{location_id}/aliases", status_code=201)
def add_alias(location_id: UUID, body: AliasInput, db: Db, actor: Reviewer):
    if not db.get(BoardingLocation, str(location_id)):
        raise Problem(404, "location_not_found", "Boarding point not found.")
    row = LocationAlias(id=str(uuid4()), location_id=str(location_id), name=body.name)
    db.add(row)
    record_event(db, actor.account.id, "location.alias_added", row.id, location_id=str(location_id))
    db.commit()
    return row


def find_alias(db, location_id, alias_id):
    row = db.get(LocationAlias, str(alias_id))
    if not row or row.location_id != str(location_id):
        raise Problem(404, "alias_not_found", "Alias not found.")
    return row


@router.patch("/{location_id}/aliases/{alias_id}")
def update_alias(location_id: UUID, alias_id: UUID, body: AliasInput, db: Db, actor: Reviewer):
    row = find_alias(db, location_id, alias_id)
    row.name, row.updated_at = body.name, utc_now()
    record_event(db, actor.account.id, "location.alias_updated", row.id)
    db.commit()
    return row


@router.delete("/{location_id}/aliases/{alias_id}", status_code=204)
def remove_alias(location_id: UUID, alias_id: UUID, db: Db, actor: Reviewer):
    row = find_alias(db, location_id, alias_id)
    record_event(db, actor.account.id, "location.alias_deleted", row.id)
    db.delete(row)
    db.commit()
