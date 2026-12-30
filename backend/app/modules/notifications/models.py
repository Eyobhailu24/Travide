from datetime import datetime

from app.core.database import Base, utc_now
from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column


class NotificationEvent(Base):
    __tablename__ = "notification_events"
    version: Mapped[int] = mapped_column(Integer, default=1, server_default="1")
    __mapper_args__ = {"version_id_col": version}
    __table_args__ = (Index("ix_notification_events_due", "status", "scheduled_at"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    dedupe_key: Mapped[str] = mapped_column(String(160), unique=True)
    title: Mapped[str] = mapped_column(String(120))
    title_am: Mapped[str] = mapped_column(String(120))
    title_om: Mapped[str | None] = mapped_column(String(120))
    body: Mapped[str] = mapped_column(Text)
    body_am: Mapped[str] = mapped_column(Text)
    body_om: Mapped[str | None] = mapped_column(Text)
    email_requested: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="0"
    )
    category: Mapped[str] = mapped_column(String(20))
    target_kind: Mapped[str] = mapped_column(String(20), default="announcement")
    target_id: Mapped[str | None] = mapped_column(String(36))
    destination_url: Mapped[str | None] = mapped_column(String(512))
    audience_account_id: Mapped[str | None] = mapped_column(ForeignKey("accounts.id"))
    author_id: Mapped[str | None] = mapped_column(ForeignKey("accounts.id"))
    automatic: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(String(20), default="draft")
    scheduled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now
    )


class NotificationRecipient(Base):
    __tablename__ = "notification_recipients"
    __table_args__ = (
        Index(
            "ix_notification_recipients_inbox", "account_id", "created_at", "event_id"
        ),
        Index("ix_notification_recipients_enqueue", "push_enqueued"),
    )
    event_id: Mapped[str] = mapped_column(
        ForeignKey("notification_events.id"), primary_key=True
    )
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id"), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now
    )
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    dismissed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    push_enqueued: Mapped[bool] = mapped_column(Boolean, default=False)
    email_enqueued: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="0"
    )


class NotificationPreference(Base):
    __tablename__ = "notification_preferences"
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id"), primary_key=True)
    routes: Mapped[bool] = mapped_column(Boolean, default=True)
    announcements: Mapped[bool] = mapped_column(Boolean, default=True)
    account: Mapped[bool] = mapped_column(Boolean, default=True)
    email_routes: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default="1"
    )
    email_announcements: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default="1"
    )
    email_account: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default="1"
    )


class PushDevice(Base):
    __tablename__ = "push_devices"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    installation_id: Mapped[str] = mapped_column(String(36), unique=True)
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id"), index=True)
    token: Mapped[str] = mapped_column(String(255), unique=True)
    session_digest: Mapped[str | None] = mapped_column(String(64))
    platform: Mapped[str] = mapped_column(String(10))
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now
    )


class PushDelivery(Base):
    __tablename__ = "push_deliveries"
    __table_args__ = (Index("ix_push_deliveries_due", "status", "next_attempt_at"),)
    event_id: Mapped[str] = mapped_column(
        ForeignKey("notification_events.id"), primary_key=True
    )
    device_id: Mapped[str] = mapped_column(
        ForeignKey("push_devices.id"), primary_key=True
    )
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id"), index=True)
    status: Mapped[str] = mapped_column(String(20), default="queued")
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    receipt_id: Mapped[str | None] = mapped_column(String(100))
    error_code: Mapped[str | None] = mapped_column(String(80))
    next_attempt_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now
    )


class EmailDelivery(Base):
    __tablename__ = "email_deliveries"
    __table_args__ = (Index("ix_email_deliveries_due", "status", "next_attempt_at"),)
    event_id: Mapped[str] = mapped_column(
        ForeignKey("notification_events.id"), primary_key=True
    )
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id"), primary_key=True)
    status: Mapped[str] = mapped_column(String(20), default="queued")
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    error_code: Mapped[str | None] = mapped_column(String(80))
    next_attempt_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now
    )
