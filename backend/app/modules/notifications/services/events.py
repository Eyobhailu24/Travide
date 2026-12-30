from uuid import uuid4

from app.core.config import settings
from app.core.database import utc_now
from app.core.problems import Problem
from app.modules.audit.service import record_event
from app.modules.notifications.models import NotificationEvent
from app.modules.admin_operations.creation import replay_creation, remember_creation
from app.modules.admin_operations.deletion import (
    locked_record,
    check_version,
    require_delete,
    block_references,
    reference_counts,
    commit_deletion,
)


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


def create_announcement(db, actor, body, request_key=None):
    replay = replay_creation(
        db, actor, "announcement", request_key, body, NotificationEvent
    )
    if replay is not None:
        return replay
    row = NotificationEvent(
        id=str(uuid4()),
        dedupe_key=f"announcement:{uuid4()}",
        category="announcements",
        target_kind="announcement",
        author_id=actor.account.id,
        **body.model_dump(mode="json", exclude={"version"}),
    )
    db.add(row)
    remember_creation(db, actor, "announcement", request_key, body, row.id)
    record_event(db, actor.account.id, "notification.created", row.id)
    db.commit()
    return row


def change_announcement(db, actor, event_id, eligible, action, version=None, **values):
    row = locked_record(db, NotificationEvent, event_id)
    if row is None:
        raise Problem(404, "notification_not_found", "Notification not found.")
    if row.automatic or row.status not in eligible:
        raise Problem(
            409,
            "notification_locked",
            "This announcement changed or is no longer editable. Refresh and try again.",
        )
    check_version(row, version)
    for key, value in values.items():
        setattr(row, key, value)
    row.updated_at = utc_now()
    record_event(db, actor.account.id, action, str(event_id))
    db.commit()
    return row


def edit_announcement(db, actor, event_id, body):
    return change_announcement(
        db,
        actor,
        event_id,
        ("draft",),
        "notification.updated",
        version=body.version,
        **body.model_dump(mode="json", exclude={"version"}),
    )


def publish_announcement(db, actor, event_id, scheduled_at, version=None):
    return change_announcement(
        db,
        actor,
        event_id,
        ("draft",),
        "notification.scheduled",
        version=version,
        status="scheduled",
        scheduled_at=scheduled_at or utc_now(),
        email_requested=settings().notification_email_enabled,
    )


def cancel_announcement(db, actor, event_id, version=None):
    change_announcement(
        db,
        actor,
        event_id,
        ("draft", "scheduled"),
        "notification.cancelled",
        version=version,
        status="cancelled",
    )


def delete_announcement(db, actor, event_id, version=None):
    require_delete(actor)
    row = locked_record(db, NotificationEvent, event_id)
    if row is None:
        return
    check_version(row, version)
    if row.automatic or row.status == "published":
        raise Problem(
            409,
            "notification_history_required",
            "Published and automatic notifications retain their delivery history and cannot be deleted.",
        )
    block_references(reference_counts(db, row))
    commit_deletion(db, actor, row, "notification.deleted")
