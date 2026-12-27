from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Index, Integer, String, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, utc_now


class TerminalListing(Base):
    __tablename__ = "terminal_listings"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    owner_id: Mapped[str] = mapped_column(ForeignKey("accounts.id"), index=True)
    location_id: Mapped[str | None] = mapped_column(ForeignKey("boarding_locations.id"), index=True)
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class TerminalRevision(Base):
    __tablename__ = "terminal_revisions"
    __table_args__ = (Index("uq_terminal_open_revision", "terminal_id", unique=True,
                            sqlite_where=text("status IN ('draft','pending','changes_requested')"),
                            postgresql_where=text("status IN ('draft','pending','changes_requested')")),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    terminal_id: Mapped[str] = mapped_column(ForeignKey("terminal_listings.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    landmark: Mapped[str] = mapped_column(String(200))
    subcity: Mapped[str] = mapped_column(String(80))
    photo_id: Mapped[str] = mapped_column(ForeignKey("terminal_photos.id"))
    status: Mapped[str] = mapped_column(String(24), default="draft", index=True)
    version: Mapped[int] = mapped_column(Integer, default=1)
    review_note: Mapped[str | None] = mapped_column(String(800))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
