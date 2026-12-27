from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Integer, JSON, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, utc_now


class TransitRoute(Base):
    __tablename__ = "transit_routes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    owner_id: Mapped[str] = mapped_column(ForeignKey("accounts.id"), index=True)
    published_revision_id: Mapped[str | None] = mapped_column(
        ForeignKey("route_revisions.id", name="fk_transit_routes_published_revision", use_alter=True),
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class RouteRevision(Base):
    __tablename__ = "route_revisions"
    __table_args__ = (
        CheckConstraint("status IN ('draft','pending','changes_requested','approved','discarded')", name="ck_revision_status"),
        CheckConstraint("transport_mode IN ('bus','minibus')", name="ck_revision_transport_mode"),
        Index("ix_route_revisions_status_updated", "status", "updated_at", "id"),
        Index("uq_route_revisions_open", "route_id", unique=True,
              postgresql_where=text("status IN ('draft','pending','changes_requested')"),
              sqlite_where=text("status IN ('draft','pending','changes_requested')")),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    route_id: Mapped[str] = mapped_column(ForeignKey("transit_routes.id"), index=True)
    author_id: Mapped[str] = mapped_column(ForeignKey("accounts.id"), index=True)
    reviewer_id: Mapped[str | None] = mapped_column(ForeignKey("accounts.id"))
    status: Mapped[str] = mapped_column(String(24), default="draft")
    version: Mapped[int] = mapped_column(Integer, default=1)
    transport_mode: Mapped[str] = mapped_column(String(10))
    terminal_name: Mapped[str] = mapped_column(String(120))
    destination_name: Mapped[str] = mapped_column(String(120))
    subcity: Mapped[str] = mapped_column(String(80))
    fare_min_minor: Mapped[int | None] = mapped_column(Integer)
    fare_max_minor: Mapped[int | None] = mapped_column(Integer)
    segment_fares: Mapped[list] = mapped_column(JSON, default=list)
    points: Mapped[list] = mapped_column(JSON)
    service_windows: Mapped[list] = mapped_column(JSON)
    notes: Mapped[str] = mapped_column(Text, default="")
    photo_id: Mapped[str | None] = mapped_column(ForeignKey("terminal_photos.id"))
    review_note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
