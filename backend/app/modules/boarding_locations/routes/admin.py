from typing import Annotated
from app.modules.admin_operations.creation import (
    RequestKey,
    replay_creation,
    remember_creation,
)
from app.modules.admin_operations.deletion import (
    locked_record,
    check_version,
    require_delete,
)
from app.modules.admin_operations.resources import delete_location
from uuid import UUID, uuid4

from fastapi import APIRouter, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select, func

from app.api.dependencies import Db
from app.core.database import utc_now
from app.core.pagination import PageQuery, SortOrder, paginate
from app.core.problems import Problem
from app.modules.audit.service import record_event
from app.modules.boarding_locations.models import BoardingLocation, LocationAlias
from app.modules.boarding_locations.repository import (
    filter_location_names,
    published_locations,
)
from app.modules.transit_routes.routes.dependencies import (
    PageCursor,
    PageLimit,
    Reviewer,
    SearchTerm,
)

router = APIRouter(
    prefix="/admin/boarding-locations", tags=["Boarding directory administration"]
)


class AliasInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(min_length=2, max_length=120)
    version: int | None = Field(default=None, ge=1)


@router.get("")
def directory(
    db: Db,
    _actor: Reviewer,
    limit: PageLimit = 25,
    cursor: PageCursor = None,
    sort: SortOrder = "-updated_at",
    q: SearchTerm = None,
):
    statement = published_locations()
    if q:
        statement = filter_location_names(statement, q.strip())
    rows, next_cursor, has_more = paginate(
        db,
        statement,
        BoardingLocation,
        PageQuery(limit, cursor, sort, f"staff-directory:{q}"),
    )
    return {"items": rows, "next_cursor": next_cursor, "has_more": has_more}


@router.get("/{location_id}/aliases")
def aliases(
    location_id: UUID,
    db: Db,
    _actor: Reviewer,
    limit: PageLimit = 25,
    cursor: PageCursor = None,
    sort: SortOrder = "-updated_at",
):
    query = select(LocationAlias).where(LocationAlias.location_id == str(location_id))
    rows, next_cursor, has_more = paginate(
        db,
        query,
        LocationAlias,
        PageQuery(limit, cursor, sort, f"aliases:{location_id}"),
    )
    return {"items": rows, "next_cursor": next_cursor, "has_more": has_more}


@router.post("/{location_id}/aliases", status_code=201)
def add_alias(
    location_id: UUID,
    body: AliasInput,
    db: Db,
    actor: Reviewer,
    request_key: RequestKey = None,
):
    replay = replay_creation(
        db,
        actor,
        "alias",
        request_key,
        {"location_id": str(location_id), **body.model_dump()},
        LocationAlias,
    )
    if replay is not None:
        return replay
    if not locked_record(db, BoardingLocation, location_id):
        raise Problem(404, "location_not_found", "Boarding point not found.")
    if db.scalar(
        select(LocationAlias.id).where(
            LocationAlias.location_id == str(location_id),
            func.lower(LocationAlias.name) == body.name.lower(),
        )
    ):
        raise Problem(
            409, "alias_exists", "This alias already exists for this boarding point."
        )
    row = LocationAlias(id=str(uuid4()), location_id=str(location_id), name=body.name)
    db.add(row)
    remember_creation(
        db,
        actor,
        "alias",
        request_key,
        {"location_id": str(location_id), **body.model_dump()},
        row.id,
    )
    record_event(
        db,
        actor.account.id,
        "location.alias_added",
        row.id,
        location_id=str(location_id),
    )
    db.commit()
    return row


def find_alias(db, location_id, alias_id):
    row = locked_record(db, LocationAlias, alias_id)
    if not row or row.location_id != str(location_id):
        raise Problem(404, "alias_not_found", "Alias not found.")
    return row


@router.patch("/{location_id}/aliases/{alias_id}")
def update_alias(
    location_id: UUID, alias_id: UUID, body: AliasInput, db: Db, actor: Reviewer
):
    locked_record(db, BoardingLocation, location_id)
    row = find_alias(db, location_id, alias_id)
    check_version(row, body.version)
    if db.scalar(
        select(LocationAlias.id).where(
            LocationAlias.location_id == str(location_id),
            LocationAlias.id != row.id,
            func.lower(LocationAlias.name) == body.name.lower(),
        )
    ):
        raise Problem(
            409, "alias_exists", "This alias already exists for this boarding point."
        )
    row.name, row.updated_at = body.name, utc_now()
    record_event(db, actor.account.id, "location.alias_updated", row.id)
    db.commit()
    return row


@router.delete("/{location_id}/aliases/{alias_id}", status_code=204)
def remove_alias(
    location_id: UUID,
    alias_id: UUID,
    db: Db,
    actor: Reviewer,
    version: Annotated[int | None, Query(ge=1)] = None,
):
    require_delete(actor)
    row = locked_record(db, LocationAlias, alias_id)
    if row is None:
        return
    if row.location_id != str(location_id):
        raise Problem(404, "alias_not_found", "Alias not found.")
    check_version(row, version)
    record_event(db, actor.account.id, "location.alias_deleted", row.id)
    db.delete(row)
    db.commit()


@router.delete("/{location_id}", status_code=204)
def remove_location(
    location_id: UUID,
    db: Db,
    actor: Reviewer,
    version: Annotated[int | None, Query(ge=1)] = None,
):
    delete_location(db, actor, str(location_id), version)


@router.get("/{location_id}")
def read_location(location_id: UUID, db: Db, _actor: Reviewer):
    row = db.get(BoardingLocation, str(location_id))
    if row is None:
        raise Problem(404, "location_not_found", "Boarding point not found.")
    return row
