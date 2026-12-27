from uuid import uuid4

from app.core.config import settings
from app.core.database import utc_now
from app.core.problems import Problem
from app.modules.audit.service import record_event
from app.modules.notifications.models import NotificationEvent
from app.modules.notifications.repository import find_event
from sqlalchemy import update


def enqueue_event(
    db,
    *,
    key,
    title,
    title_am,
    body,
    body_am,
    title_om=None,
    body_om=None,
    category="routes",
    target_kind="route",
    target_id=None,
    account_id=None,
):
    event = NotificationEvent(
        id=str(uuid4()),
        dedupe_key=key,
        title=title,
        title_am=title_am,
        body=body,
        body_am=body_am,
        title_om=title_om,
        body_om=body_om,
        email_requested=settings().notification_email_enabled,
        category=category,
        target_kind=target_kind,
        target_id=target_id,
        audience_account_id=account_id,
        automatic=True,
        status="scheduled",
        scheduled_at=utc_now(),
    )
    db.add(event)
    return event


def route_approved(db, revision):
    return enqueue_event(
        db,
        key=f"route.approved:{revision.id}",
        title="Route updated",
        title_am="መስመር ተዘምኗል",
        title_om="Daandiin haaromfameera",
        body_om=f"{revision.terminal_name} → {revision.destination_name}. Gatii, buufata fi sa’aatii ammaa ilaaluuf daandii mirkanaa’e bani.",
        body=f"{revision.terminal_name} → {revision.destination_name}. Open the approved route for current fares, stops and hours.",
        body_am=f"{revision.terminal_name} → {revision.destination_name}። ወቅታዊ ዋጋ፣ መሳፈሪያና ሰዓት ለማየት መስመሩን ይክፈቱ።",
        target_id=revision.route_id,
    )


def create_announcement(db, actor, body):
    row = NotificationEvent(
        id=str(uuid4()),
        dedupe_key=f"announcement:{uuid4()}",
        category="announcements",
        target_kind="announcement",
        author_id=actor.account.id,
        **body.model_dump(mode="json"),
    )
    db.add(row)
    record_event(db, actor.account.id, "notification.created", row.id)
    db.commit()
    return row


def change_announcement(db, actor, event_id, eligible, action, **values):
    result = db.execute(
        update(NotificationEvent)
        .where(
            NotificationEvent.id == str(event_id),
            NotificationEvent.automatic.is_(False),
            NotificationEvent.status.in_(eligible),
        )
        .values(updated_at=utc_now(), **values)
    )
    if result.rowcount != 1:
        raise Problem(
            409,
            "notification_locked",
            "This announcement changed or is no longer editable. Refresh and try again.",
        )
    record_event(db, actor.account.id, action, str(event_id))
    db.commit()
    return find_event(db, event_id)


def edit_announcement(db, actor, event_id, body):
    return change_announcement(
        db,
        actor,
        event_id,
        ("draft",),
        "notification.updated",
        **body.model_dump(mode="json"),
    )


def publish_announcement(db, actor, event_id, scheduled_at):
    return change_announcement(
        db,
        actor,
        event_id,
        ("draft",),
        "notification.scheduled",
        status="scheduled",
        scheduled_at=scheduled_at or utc_now(),
        email_requested=settings().notification_email_enabled,
    )


def cancel_announcement(db, actor, event_id):
    change_announcement(
        db,
        actor,
        event_id,
        ("draft", "scheduled"),
        "notification.cancelled",
        status="cancelled",
    )
