from typing import Annotated
from uuid import UUID
from fastapi import APIRouter, Query
from sqlalchemy import update
from app.api.dependencies import CurrentActor, Db
from app.core.database import utc_now
from app.modules.notifications.models import NotificationRecipient
from app.modules.notifications.schemas import DeviceInput, PreferenceInput
from app.modules.notifications.repository import (
    find_event,
    owned_recipient,
    inbox_view,
    inbox_page,
)
from app.modules.notifications.services.devices import (
    register_device,
    remove_device,
    preferences,
    save_preferences,
)

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("")
def inbox(
    db: Db,
    actor: CurrentActor,
    page: Annotated[int, Query(ge=1, le=100000)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
    unread: bool = False,
):
    return inbox_page(db, actor.account.id, page, page_size, unread)


@router.get("/preferences")
def read_preferences(db: Db, actor: CurrentActor):
    return preferences(db, actor.account.id)


@router.put("/preferences")
def update_preferences(body: PreferenceInput, db: Db, actor: CurrentActor):
    return save_preferences(db, actor, body)


@router.post("/devices", status_code=201)
def add_device(body: DeviceInput, db: Db, actor: CurrentActor):
    return register_device(db, actor, body)


@router.delete("/devices/{device_id}", status_code=204)
def delete_device(device_id: UUID, db: Db, actor: CurrentActor):
    remove_device(db, actor, device_id)


@router.post("/read-all", status_code=204)
def read_all(db: Db, actor: CurrentActor):
    db.execute(
        update(NotificationRecipient)
        .where(
            NotificationRecipient.account_id == actor.account.id,
            NotificationRecipient.read_at.is_(None),
            NotificationRecipient.dismissed_at.is_(None),
        )
        .values(read_at=utc_now())
    )
    db.commit()


@router.get("/{event_id}")
def detail(event_id: UUID, db: Db, actor: CurrentActor):
    return inbox_view(
        find_event(db, event_id), owned_recipient(db, actor.account.id, event_id)
    )


@router.post("/{event_id}/read", status_code=204)
def mark_read(event_id: UUID, db: Db, actor: CurrentActor):
    row = owned_recipient(db, actor.account.id, event_id)
    row.read_at = row.read_at or utc_now()
    db.commit()


@router.post("/{event_id}/unread", status_code=204)
def mark_unread(event_id: UUID, db: Db, actor: CurrentActor):
    row = owned_recipient(db, actor.account.id, event_id)
    row.read_at = None
    db.commit()


@router.delete("/{event_id}", status_code=204)
def dismiss(event_id: UUID, db: Db, actor: CurrentActor):
    row = owned_recipient(db, actor.account.id, event_id)
    row.dismissed_at = utc_now()
    db.commit()
