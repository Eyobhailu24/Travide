from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, utc_now


class Plan(Base):
    __tablename__ = "subscription_plans"
    id: Mapped[str] = mapped_column(String(20), primary_key=True)
    default_minor: Mapped[int] = mapped_column(Integer, default=10000)
    android_product: Mapped[str | None] = mapped_column(String(120))
    android_offer: Mapped[str | None] = mapped_column(String(120))
    ios_product: Mapped[str | None] = mapped_column(String(120))
    android_price_label: Mapped[str | None] = mapped_column(String(60))
    ios_price_label: Mapped[str | None] = mapped_column(String(60))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class Subscription(Base):
    __tablename__ = "subscriptions"
    __table_args__ = (UniqueConstraint("provider", "external_id", name="uq_provider_subscription"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id"), index=True)
    provider: Mapped[str] = mapped_column(String(12))
    external_id: Mapped[str] = mapped_column(String(500))
    product: Mapped[str | None] = mapped_column(String(120))
    amount_minor: Mapped[int | None] = mapped_column(Integer)
    currency: Mapped[str | None] = mapped_column(String(3))
    status: Mapped[str] = mapped_column(String(20))
    valid_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
