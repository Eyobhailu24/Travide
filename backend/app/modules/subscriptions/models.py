from datetime import datetime

from app.core.database import Base, utc_now
from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column


class Plan(Base):
    __tablename__ = "subscription_plans"
    __table_args__ = (
        Index(
            "uq_published_default_plan",
            "is_default",
            unique=True,
            postgresql_where=text("is_default=true"),
            sqlite_where=text("is_default=1"),
        ),
    )
    id: Mapped[str] = mapped_column(String(20), primary_key=True)
    name: Mapped[str] = mapped_column(String(80), default="Monthly pass")
    name_am: Mapped[str | None] = mapped_column(String(80))
    name_om: Mapped[str | None] = mapped_column(String(80))
    status: Mapped[str] = mapped_column(String(12), default="draft")
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)
    chapa_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    version: Mapped[int] = mapped_column(Integer, default=1)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now
    )
    default_minor: Mapped[int] = mapped_column(Integer, default=10000)
    android_product: Mapped[str | None] = mapped_column(String(120))
    android_offer: Mapped[str | None] = mapped_column(String(120))
    ios_product: Mapped[str | None] = mapped_column(String(120))
    android_price_label: Mapped[str | None] = mapped_column(String(60))
    ios_price_label: Mapped[str | None] = mapped_column(String(60))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now
    )


class Subscription(Base):
    __tablename__ = "subscriptions"
    __table_args__ = (
        UniqueConstraint("provider", "external_id", name="uq_provider_subscription"),
        UniqueConstraint("account_id", "checkout_key", name="uq_account_checkout_key"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id"), index=True)
    plan_id: Mapped[str | None] = mapped_column(ForeignKey("subscription_plans.id"))
    plan_version: Mapped[int | None] = mapped_column(Integer)
    checkout_key: Mapped[str | None] = mapped_column(String(36))
    checkout_url: Mapped[str | None] = mapped_column(String(1024))
    provider: Mapped[str] = mapped_column(String(12))
    external_id: Mapped[str] = mapped_column(String(500))
    product: Mapped[str | None] = mapped_column(String(120))
    amount_minor: Mapped[int | None] = mapped_column(Integer)
    currency: Mapped[str | None] = mapped_column(String(3))
    status: Mapped[str] = mapped_column(String(20))
    valid_until: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), index=True
    )
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now
    )
