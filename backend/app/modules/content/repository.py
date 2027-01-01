import binascii
import json
from base64 import b64decode, urlsafe_b64encode
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import and_, func, or_, select

from app.core.database import utc_now
from app.core.problems import Problem
from app.modules.content.models import SponsorAd


def active(model):
    now = utc_now()
    return (
        select(model)
        .where(
            model.status == "published",
            or_(model.starts_at.is_(None), model.starts_at <= now),
            or_(model.ends_at.is_(None), model.ends_at > now),
        )
        .order_by(model.published_at.desc().nulls_last(), model.id.desc())
    )


def public_sponsor_page(db, limit, cursor=None):
    """Bounded active-only feed, ordered by publication time and unique ID."""
    published = func.coalesce(SponsorAd.published_at, SponsorAd.created_at)
    statement = active(SponsorAd).order_by(None)
    if cursor:
        try:
            values = json.loads(
                b64decode(
                    cursor + "=" * (-len(cursor) % 4), altchars=b"-_", validate=True
                )
            )
            if not isinstance(values, list) or len(values) != 3:
                raise ValueError
            scope, stamp, row_id = values
            if scope != "public-sponsors-v1" or not all(
                isinstance(value, str) for value in (scope, stamp, row_id)
            ):
                raise ValueError
            at = datetime.fromisoformat(stamp)
            if at.tzinfo is None:
                raise ValueError
            row_id = str(UUID(row_id))
        except (ValueError, TypeError, binascii.Error, UnicodeError):
            raise Problem(
                400, "invalid_cursor", "Reload sponsors to continue."
            ) from None
        statement = statement.where(
            or_(published < at, and_(published == at, SponsorAd.id < row_id))
        )
    rows = list(
        db.scalars(
            statement.order_by(published.desc(), SponsorAd.id.desc()).limit(limit + 1)
        )
    )
    more = len(rows) > limit
    rows = rows[:limit]
    next_cursor = None
    if more:
        row = rows[-1]
        stamp = row.published_at or row.created_at
        if stamp.tzinfo is None:
            stamp = stamp.replace(tzinfo=UTC)
        next_cursor = (
            urlsafe_b64encode(
                json.dumps(["public-sponsors-v1", stamp.isoformat(), row.id]).encode()
            )
            .decode()
            .rstrip("=")
        )
    return rows, next_cursor, more
