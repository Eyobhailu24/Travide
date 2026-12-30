from datetime import UTC, datetime

from app.core.problems import Problem
from app.modules.notifications.models import (
    EmailDelivery,
    NotificationEvent,
    NotificationRecipient,
    PushDelivery,
)
from sqlalchemy import func, select


def find_event(db, event_id):
    row = db.get(NotificationEvent, str(event_id))
    if row is None:
        raise Problem(404, "notification_not_found", "Notification not found.")
    return row


def owned_recipient(db, account_id, event_id):
    row = db.get(NotificationRecipient, (str(event_id), account_id))
    if not row or row.dismissed_at:
        raise Problem(404, "notification_not_found", "Notification not found.")
    return row


def event_view(row):
    return {
        key: time_value(getattr(row, key))
        for key in (
            "id",
            "version",
            "title",
            "title_am",
            "title_om",
            "body",
            "body_am",
            "body_om",
            "category",
            "target_kind",
            "target_id",
            "destination_url",
            "automatic",
            "status",
            "scheduled_at",
            "published_at",
            "created_at",
            "updated_at",
        )
    }


def inbox_view(event, recipient):
    return event_view(event) | {
        "read_at": time_value(recipient.read_at),
        "created_at": time_value(recipient.created_at),
    }


def inbox_page(db, account_id, page, page_size, unread):
    statement = (
        select(NotificationEvent, NotificationRecipient)
        .join(
            NotificationRecipient,
            NotificationRecipient.event_id == NotificationEvent.id,
        )
        .where(
            NotificationRecipient.account_id == account_id,
            NotificationRecipient.dismissed_at.is_(None),
        )
    )
    if unread:
        statement = statement.where(NotificationRecipient.read_at.is_(None))
    total = db.scalar(select(func.count()).select_from(statement.subquery()))
    count = db.scalar(
        select(func.count())
        .select_from(NotificationRecipient)
        .where(
            NotificationRecipient.account_id == account_id,
            NotificationRecipient.dismissed_at.is_(None),
            NotificationRecipient.read_at.is_(None),
        )
    )
    pages = max(1, (total + page_size - 1) // page_size)
    page = min(page, pages)
    rows = db.execute(
        statement.order_by(
            NotificationRecipient.created_at.desc(), NotificationEvent.id.desc()
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return {
        "items": [inbox_view(event, recipient) for event, recipient in rows],
        "total": total,
        "page": page,
        "page_count": pages,
        "page_size": page_size,
        "unread_count": count,
    }


def delivery_counts(db, event_id):
    counts = dict(
        db.execute(
            select(PushDelivery.status, func.count())
            .where(PushDelivery.event_id == event_id)
            .group_by(PushDelivery.status)
        ).all()
    )
    return {
        "recipients": db.scalar(
            select(func.count())
            .select_from(NotificationRecipient)
            .where(NotificationRecipient.event_id == event_id)
        ),
        "push": counts,
        "email": dict(
            db.execute(
                select(EmailDelivery.status, func.count())
                .where(EmailDelivery.event_id == event_id)
                .group_by(EmailDelivery.status)
            ).all()
        ),
    }


def time_value(value):
    return (
        value.replace(tzinfo=UTC)
        if isinstance(value, datetime) and value.tzinfo is None
        else value
    )


def admin_page(db, page, page_size, status, q, sort):
    statement = select(NotificationEvent)
    if status:
        statement = statement.where(NotificationEvent.status == status)
    if q:
        statement = statement.where(
            NotificationEvent.title.icontains(q, autoescape=True)
            | NotificationEvent.title_am.icontains(q, autoescape=True)
            | NotificationEvent.title_om.icontains(q, autoescape=True)
        )
    total = db.scalar(select(func.count()).select_from(statement.subquery()))
    pages = max(1, (total + page_size - 1) // page_size)
    page = min(page, pages)
    column = getattr(NotificationEvent, sort.removeprefix("-"))
    column = column.desc() if sort.startswith("-") else column.asc()
    rows = db.scalars(
        statement.order_by(column, NotificationEvent.id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return {
        "items": [event_view(row) | delivery_counts(db, row.id) for row in rows],
        "total": total,
        "page": page,
        "page_size": page_size,
        "page_count": pages,
    }
