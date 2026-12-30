from typing import Annotated
from uuid import UUID
from fastapi import APIRouter, Depends, Query
from app.api.dependencies import Actor, Db, require_permission
from app.modules.notifications.schemas import AnnouncementInput, PublishInput
from app.modules.notifications.repository import (
    find_event,
    event_view,
    delivery_counts,
    admin_page,
)
from app.modules.notifications.services.events import (
    create_announcement,
    edit_announcement,
    publish_announcement,
    cancel_announcement,
    delete_announcement,
)
from app.modules.admin_operations.creation import RequestKey

Admin = Annotated[
    Actor, Depends(require_permission("staff.enter", "notifications.manage"))
]
router = APIRouter(prefix="/admin/notifications", tags=["Notification administration"])


@router.get("")
def listing(
    db: Db,
    _actor: Admin,
    page: Annotated[int, Query(ge=1, le=100000)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
    status: Annotated[
        str, Query(pattern="^(draft|scheduled|published|cancelled)?$")
    ] = "",
    q: Annotated[str, Query(max_length=120)] = "",
    sort: Annotated[
        str, Query(pattern="^-?(created_at|title|status)$")
    ] = "-created_at",
):
    return admin_page(db, page, page_size, status, q, sort)


@router.get("/{event_id}")
def detail(event_id: UUID, db: Db, _actor: Admin):
    return event_view(find_event(db, event_id)) | delivery_counts(db, str(event_id))


@router.post("", status_code=201)
def create(
    body: AnnouncementInput, db: Db, actor: Admin, request_key: RequestKey = None
):
    return event_view(create_announcement(db, actor, body, request_key))


@router.patch("/{event_id}")
def edit(event_id: UUID, body: AnnouncementInput, db: Db, actor: Admin):
    return event_view(edit_announcement(db, actor, event_id, body))


@router.post("/{event_id}/publish")
def publish(event_id: UUID, body: PublishInput, db: Db, actor: Admin):
    return event_view(
        publish_announcement(db, actor, event_id, body.scheduled_at, body.version)
    )


@router.delete("/{event_id}", status_code=204)
def delete(
    event_id: UUID,
    db: Db,
    actor: Admin,
    version: Annotated[int | None, Query(ge=1)] = None,
):
    delete_announcement(db, actor, event_id, version)


@router.post("/{event_id}/cancel", status_code=204)
def cancel(
    event_id: UUID,
    db: Db,
    actor: Admin,
    version: Annotated[int | None, Query(ge=1)] = None,
):
    cancel_announcement(db, actor, event_id, version)
