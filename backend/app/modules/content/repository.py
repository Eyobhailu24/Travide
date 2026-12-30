from sqlalchemy import or_, select

from app.core.database import utc_now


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
