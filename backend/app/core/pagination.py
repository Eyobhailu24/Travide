import json
from base64 import urlsafe_b64decode, urlsafe_b64encode
from dataclasses import dataclass
from datetime import datetime
from typing import Literal

from sqlalchemy import and_, or_

from app.core.problems import Problem

SortOrder = Literal["updated_at", "-updated_at", "created_at", "-created_at"]


@dataclass(frozen=True)
class PageQuery:
    limit: int
    cursor: str | None
    sort: SortOrder
    scope: str


def read_cursor(query: PageQuery) -> tuple[datetime, str] | None:
    if query.cursor is None:
        return None
    try:
        scope, sort, timestamp, row_id = json.loads(urlsafe_b64decode(query.cursor + "==="))
        if scope != query.scope or sort != query.sort or len(row_id) != 36:
            raise ValueError
        return datetime.fromisoformat(timestamp), row_id
    except (ValueError, TypeError, UnicodeError):
        raise Problem(400, "invalid_cursor", "Start again from the first page.") from None


def paginate(db, statement, model, query: PageQuery):
    descending = query.sort.startswith("-")
    field = query.sort.removeprefix("-")
    column = getattr(model, field)
    boundary = read_cursor(query)
    if boundary:
        value, row_id = boundary
        compare_value = column < value if descending else column > value
        compare_id = model.id < row_id if descending else model.id > row_id
        statement = statement.where(or_(compare_value, and_(column == value, compare_id)))
    order = (column.desc(), model.id.desc()) if descending else (column.asc(), model.id.asc())
    rows = list(db.scalars(statement.order_by(*order).limit(query.limit + 1)))
    has_more = len(rows) > query.limit
    rows = rows[:query.limit]
    cursor = None
    if has_more:
        last = rows[-1]
        payload = (query.scope, query.sort, getattr(last, field).isoformat(), last.id)
        cursor = urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
    return rows, cursor, has_more
