from datetime import timedelta

from app.core.config import settings
from app.core.database import SessionLocal, utc_now
from app.integrations.expo_push.client import ExpoPushClient
from app.modules.access.models import AccountRole
from app.modules.accounts.models import Account, AccountSession
from app.modules.accounts.profile_models import AccountProfile
from app.modules.notifications.models import (
    NotificationEvent,
    NotificationRecipient,
    PushDelivery,
    PushDevice,
)
from app.modules.notifications.services.devices import preferences
from app.modules.notifications.services.email_dispatch import (
    enqueue_emails,
    send_emails,
)
from app.modules.notifications.services.localization import event_text
from sqlalchemy import exists, literal, select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert


def publish_due():
    with SessionLocal.begin() as db:
        events = list(
            db.scalars(
                select(NotificationEvent)
                .where(
                    NotificationEvent.status == "scheduled",
                    NotificationEvent.scheduled_at <= utc_now(),
                )
                .order_by(NotificationEvent.scheduled_at)
                .limit(10)
                .with_for_update(skip_locked=True)
            )
        )
        insert = (
            pg_insert if db.get_bind().dialect.name == "postgresql" else sqlite_insert
        )
        for event in events:
            claimed = db.execute(
                update(NotificationEvent)
                .where(
                    NotificationEvent.id == event.id,
                    NotificationEvent.status == "scheduled",
                )
                .values(status="published")
            )
            if claimed.rowcount != 1:
                continue
            audience = select(
                literal(event.id), Account.id, literal(utc_now()), literal(False)
            ).where(Account.active.is_(True))
            if event.audience_account_id:
                audience = audience.where(Account.id == event.audience_account_id)
            else:
                audience = audience.where(
                    exists(
                        select(AccountRole.account_id).where(
                            AccountRole.account_id == Account.id,
                            AccountRole.role_code == "passenger",
                        )
                    )
                )
            db.execute(
                insert(NotificationRecipient)
                .from_select(
                    ["event_id", "account_id", "created_at", "push_enqueued"], audience
                )
                .on_conflict_do_nothing(index_elements=["event_id", "account_id"])
            )
            event.status = "published"
            event.published_at = utc_now()
            event.updated_at = utc_now()


def enqueue_devices():
    with SessionLocal.begin() as db:
        rows = list(
            db.scalars(
                select(NotificationRecipient)
                .where(NotificationRecipient.push_enqueued.is_(False))
                .order_by(NotificationRecipient.created_at)
                .limit(100)
                .with_for_update(skip_locked=True)
            )
        )
        for recipient in rows:
            event = db.get(NotificationEvent, recipient.event_id)
            if recipient.dismissed_at is None and preferences(
                db, recipient.account_id
            ).get(event.category, True):
                devices = db.scalars(
                    select(PushDevice).where(
                        PushDevice.account_id == recipient.account_id,
                        PushDevice.active.is_(True),
                    )
                )
                for device in devices:
                    if db.get(PushDelivery, (event.id, device.id)) is None:
                        db.add(
                            PushDelivery(
                                event_id=event.id,
                                device_id=device.id,
                                account_id=recipient.account_id,
                            )
                        )
            recipient.push_enqueued = True


def push_messages():
    if not settings().push_delivery_enabled:
        return
    messages = []
    keys = []
    with SessionLocal.begin() as db:
        jobs = list(
            db.scalars(
                select(PushDelivery)
                .where(
                    PushDelivery.status.in_(("queued", "retry", "sending")),
                    PushDelivery.next_attempt_at <= utc_now(),
                )
                .order_by(PushDelivery.next_attempt_at)
                .limit(100)
                .with_for_update(skip_locked=True)
            )
        )
        for job in jobs:
            device = db.get(PushDevice, job.device_id)
            event = db.get(NotificationEvent, job.event_id)
            account = db.get(Account, job.account_id)
            recipient = db.get(NotificationRecipient, (job.event_id, job.account_id))
            session = (
                db.get(AccountSession, device.session_digest)
                if device.session_digest
                else None
            )
            if (
                not session
                or aware(session.expires_at) <= utc_now()
                or not device.active
                or device.account_id != job.account_id
                or not account.active
                or not recipient
                or recipient.dismissed_at
                or not preferences(db, job.account_id).get(event.category, True)
            ):
                job.status = "skipped"
                continue
            if job.attempts >= 8:
                job.status = "failed"
                job.error_code = "retry_limit"
                continue
            profile = db.get(AccountProfile, job.account_id)
            title, body = event_text(event, profile.locale if profile else "en")
            messages.append(
                {
                    "to": device.token,
                    "title": title,
                    "body": body,
                    "sound": "default",
                    "channelId": "travide-updates",
                    "data": {"notification_id": event.id},
                }
            )
            keys.append((job.event_id, job.device_id))
            job.status = "sending"
            job.updated_at = utc_now()
            job.attempts += 1
            job.next_attempt_at = utc_now() + timedelta(minutes=2)
    if not messages:
        return
    try:
        with ExpoPushClient() as client:
            results = client.send(messages)
    except Exception:
        results = [
            {"status": "error", "details": {"error": "temporary_provider_failure"}}
            for _ in keys
        ]
    with SessionLocal.begin() as db:
        for key, result in zip(keys, results):
            job = db.get(PushDelivery, key)
            if result.get("status") == "ok" and result.get("id"):
                job.receipt_id = result["id"]
                job.status = "receipt_pending"
                job.next_attempt_at = utc_now() + timedelta(minutes=15)
            else:
                apply_error(
                    db, job, result.get("details", {}).get("error", "provider_error")
                )
            job.updated_at = utc_now()


def apply_error(db, job, code):
    job.error_code = code[:80]
    if code == "DeviceNotRegistered":
        device = db.get(PushDevice, job.device_id)
        # Do not disable a token that rotated after the failed job was claimed.
        if device.account_id == job.account_id and aware(device.updated_at) <= aware(
            job.updated_at
        ):
            device.active = False
        job.status = "failed"
    elif code in {"MessageTooBig", "InvalidCredentials", "MismatchSenderId"}:
        job.status = "failed"
    else:
        job.status = "retry" if job.attempts < 8 else "failed"
        job.next_attempt_at = utc_now() + timedelta(
            seconds=min(3600, 30 * 2**job.attempts)
        )


def check_receipts():
    if not settings().push_delivery_enabled:
        return
    with SessionLocal.begin() as db:
        rows = list(
            db.scalars(
                select(PushDelivery)
                .where(
                    PushDelivery.status == "receipt_pending",
                    PushDelivery.next_attempt_at <= utc_now(),
                )
                .limit(100)
                .with_for_update(skip_locked=True)
            )
        )
        keys = [(row.event_id, row.device_id, row.receipt_id) for row in rows]
        for row in rows:
            row.next_attempt_at = utc_now() + timedelta(minutes=5)
    if not keys:
        return
    try:
        with ExpoPushClient() as client:
            results = client.receipts([key[2] for key in keys])
    except Exception:
        return
    with SessionLocal.begin() as db:
        for event_id, device_id, receipt_id in keys:
            row = db.get(PushDelivery, (event_id, device_id))
            result = results.get(receipt_id)
            if not result:
                if utc_now() - aware(row.updated_at) > timedelta(hours=24):
                    row.status = "unknown"
                    row.error_code = "receipt_unavailable"
                continue
            if result.get("status") == "ok":
                row.status = "provider_accepted"
                row.error_code = None
            else:
                apply_error(
                    db, row, result.get("details", {}).get("error", "provider_error")
                )
            row.updated_at = utc_now()


def aware(value):
    from datetime import UTC

    return value if value.tzinfo else value.replace(tzinfo=UTC)


def tick():
    publish_due()
    enqueue_devices()
    enqueue_emails()
    push_messages()
    check_receipts()
    send_emails()
