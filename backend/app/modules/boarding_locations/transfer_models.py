from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Integer, String, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, utc_now


class TransferLink(Base):
    __tablename__ = "transfer_links"
    __table_args__ = (
        CheckConstraint("from_location_id <> to_location_id", name="ck_transfer_distinct_locations"),
        CheckConstraint("distance_m BETWEEN 1 AND 2000", name="ck_transfer_walking_distance"),
        Index("uq_transfer_links_active_direction", "from_location_id", "to_location_id", unique=True,
              postgresql_where=text("archived_at IS NULL"), sqlite_where=text("archived_at IS NULL")),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    from_location_id: Mapped[str] = mapped_column(ForeignKey("boarding_locations.id"), index=True)
    to_location_id: Mapped[str] = mapped_column(ForeignKey("boarding_locations.id"), index=True)
    distance_m: Mapped[int] = mapped_column(Integer)
    duration_seconds: Mapped[int | None] = mapped_column(Integer)
    instructions: Mapped[str] = mapped_column(String(400))
    verified_by: Mapped[str] = mapped_column(ForeignKey("accounts.id"))
    version: Mapped[int] = mapped_column(Integer, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
