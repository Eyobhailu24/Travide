import logging
from datetime import timedelta
from email.utils import parseaddr
from smtplib import SMTPException, SMTPRecipientsRefused, SMTPResponseException

from app.core.config import settings
from app.core.database import SessionLocal, utc_now
from app.integrations.email.client import MailClient
from app.integrations.email.templates import render_email
from app.modules.accounts.models import Account
from app.modules.accounts.profile_models import AccountProfile
from app.modules.notifications.models import (
    EmailDelivery,
    NotificationEvent,
    NotificationRecipient,
)
from app.modules.notifications.services.devices import preferences
from app.modules.notifications.services.localization import event_text
from sqlalchemy import select

logger = logging.getLogger(__name__)


def enqueue_emails():
    if not settings().notification_email_enabled:
        return
    with SessionLocal.begin() as db:
        rows = list(
            db.scalars(
                select(NotificationRecipient)
                .join(
                    NotificationEvent,
                    NotificationEvent.id == NotificationRecipient.event_id,
                )
                .where(
                    NotificationRecipient.email_enqueued.is_(False),
                    NotificationEvent.email_requested.is_(True),
                )
                .order_by(NotificationRecipient.created_at)
                .limit(100)
                .with_for_update(skip_locked=True)
            )
        )
        for row in rows:
            event = db.get(NotificationEvent, row.event_id)
            account = db.get(Account, row.account_id)
            profile = db.get(AccountProfile, row.account_id)
            if (
                account
                and account.active
                and profile
                and profile.email_verified_at
                and preferences(db, row.account_id).get("email_" + event.category, True)
                and db.get(EmailDelivery, (event.id, account.id)) is None
            ):
                db.add(EmailDelivery(event_id=event.id, account_id=account.id))
            row.email_enqueued = True


def send_emails():
    cfg = settings()
    if not cfg.notification_email_enabled or not cfg.smtp_host or not cfg.smtp_from:
        return
    deliveries = []
    with SessionLocal.begin() as db:
        jobs = list(
            db.scalars(
                select(EmailDelivery)
                .where(
                    EmailDelivery.status.in_(("queued", "retry", "sending")),
                    EmailDelivery.next_attempt_at <= utc_now(),
                )
                .order_by(EmailDelivery.next_attempt_at)
                .limit(10)
                .with_for_update(skip_locked=True)
            )
        )
        for job in jobs:
            event = db.get(NotificationEvent, job.event_id)
            account = db.get(Account, job.account_id)
            profile = db.get(AccountProfile, job.account_id)
            recipient = db.get(NotificationRecipient, (job.event_id, job.account_id))
            if (
                not account
                or not account.active
                or not profile
                or not profile.email_verified_at
                or not recipient
                or recipient.dismissed_at
                or not preferences(db, job.account_id).get(
                    "email_" + event.category, True
                )
            ):
                job.status = "skipped"
                continue
            if job.attempts >= 6:
                job.status = "failed"
                job.error_code = "retry_limit"
                continue
            title, body = event_text(event, profile.locale)
            link = cfg.website_origin.rstrip("/") + "/?notification=" + event.id
            text, html = render_email(
                title=title,
                body=body,
                locale=profile.locale,
                url=link,
                brand_origin=cfg.website_origin.rstrip("/"),
            )
            deliveries.append(
                ((job.event_id, job.account_id), account.email, title, text, html)
            )
            job.status = "sending"
            job.attempts += 1
            job.updated_at = utc_now()
            job.next_attempt_at = utc_now() + timedelta(minutes=3)
    if not deliveries:
        return
    results = {}
    try:
        with MailClient() as client:
            for key, destination, title, text, html in deliveries:
                try:
                    client.send(
                        destination=destination,
                        subject=title,
                        text=text,
                        html=html,
                        message_id=f"<travide.{key[0]}.{key[1]}@{parseaddr(cfg.smtp_from)[1].split('@')[-1]}>",
                    )
                    results[key] = ("smtp_accepted", None)
                except SMTPRecipientsRefused:
                    results[key] = ("failed", "recipient_refused")
                except SMTPResponseException as failure:
                    results[key] = (
                        "failed" if failure.smtp_code >= 500 else "retry",
                        "smtp_" + str(failure.smtp_code),
                    )
    except (OSError, SMTPException):
        logger.warning(
            "Notification email transport unavailable; queued jobs will retry."
        )
    with SessionLocal.begin() as db:
        for key, *_ in deliveries:
            job = db.get(EmailDelivery, key)
            status, error = results.get(key, ("retry", "smtp_unavailable"))
            job.status = "failed" if status == "retry" and job.attempts >= 6 else status
            job.error_code = error
            job.updated_at = utc_now()
            if job.status == "retry":
                job.next_attempt_at = utc_now() + timedelta(
                    seconds=min(3600, 30 * 2**job.attempts)
                )
