from uuid import UUID

from fastapi import APIRouter, Query
from typing import Annotated
from app.modules.admin_operations.resources import delete_transfer as remove_transfer
from app.modules.admin_operations.creation import RequestKey, replay_creation
from sqlalchemy import select

from app.api.dependencies import Db
from app.core.pagination import PageQuery, SortOrder, paginate
from app.modules.boarding_locations.services.transfers import (
    active_transfer,
    create_transfer,
    edit_transfer,
    transfer_view,
)
from app.modules.boarding_locations.transfer_models import TransferLink
from app.modules.boarding_locations.transfer_schemas import (
    TransferInput,
    TransferUpdate,
    TransferView,
)
from app.modules.transit_routes.routes.dependencies import (
    PageCursor,
    PageLimit,
    Reviewer,
)
from app.modules.transit_routes.schemas import Page

router = APIRouter(prefix="/admin/transfer-links", tags=["Verified transfer links"])


@router.get("", response_model=Page[TransferView])
def list_transfers(
    db: Db,
    _actor: Reviewer,
    limit: PageLimit = 25,
    cursor: PageCursor = None,
    sort: SortOrder = "-updated_at",
    from_location_id: UUID | None = None,
):
    statement = select(TransferLink).where(TransferLink.archived_at.is_(None))
    if from_location_id:
        statement = statement.where(
            TransferLink.from_location_id == str(from_location_id)
        )
    rows, next_cursor, has_more = paginate(
        db,
        statement,
        TransferLink,
        PageQuery(limit, cursor, sort, f"transfers:{from_location_id}"),
    )
    return {
        "items": [transfer_view(db, row) for row in rows],
        "next_cursor": next_cursor,
        "has_more": has_more,
    }


@router.get("/{link_id}", response_model=TransferView)
def get_transfer(link_id: UUID, db: Db, _actor: Reviewer):
    return transfer_view(db, active_transfer(db, str(link_id)))


@router.post("", status_code=201, response_model=TransferView)
def add_transfer(
    body: TransferInput, db: Db, actor: Reviewer, request_key: RequestKey = None
):
    replay = replay_creation(db, actor, "transfer", request_key, body, TransferLink)
    if replay is not None:
        return transfer_view(db, replay)
    return transfer_view(
        db,
        create_transfer(
            db, actor.account.id, body, request_key=request_key, actor=actor
        ),
    )


@router.patch("/{link_id}", response_model=TransferView)
def update_transfer(link_id: UUID, body: TransferUpdate, db: Db, actor: Reviewer):
    return transfer_view(db, edit_transfer(db, actor.account.id, str(link_id), body))


@router.delete("/{link_id}", status_code=204)
def delete_transfer(
    link_id: UUID,
    db: Db,
    actor: Reviewer,
    version: Annotated[int | None, Query(ge=1)] = None,
):
    remove_transfer(db, actor, str(link_id), version)
