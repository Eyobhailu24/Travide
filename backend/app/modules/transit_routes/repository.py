import json

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.api.dependencies import Actor
from app.core.pagination import PageQuery, SortOrder, paginate
from app.core.problems import Problem
from app.modules.transit_routes.models import RouteRevision, TransitRoute
from app.modules.transit_routes.schemas import Mode, RevisionStatus


def get_route(db: Session, route_id: str) -> TransitRoute:
    route = db.get(TransitRoute, route_id)
    if not route or route.archived_at:
        raise Problem(404, "route_not_found", "Route not found.")
    return route


def get_revision(db: Session, revision_id: str, actor: Actor) -> RouteRevision:
    revision = db.get(RouteRevision, revision_id)
    if not revision or (revision.author_id != actor.account.id and "routes.review" not in actor.permissions):
        raise Problem(404, "revision_not_found", "Route submission not found.")
    return revision


def get_public_revision(db: Session, route_id: str) -> RouteRevision:
    route = get_route(db, route_id)
    revision = db.get(RouteRevision, route.published_revision_id) if route.published_revision_id else None
    if not revision:
        raise Problem(404, "route_not_found", "Route not found.")
    return revision


def list_revisions(db: Session, *, scope: str, limit: int, cursor: str | None, sort: SortOrder,
                   mode: Mode | None, status: RevisionStatus | None, q: str | None, owner_id: str | None = None):
    statement = select(RouteRevision).join(TransitRoute, TransitRoute.id == RouteRevision.route_id)
    statement = statement.where(TransitRoute.archived_at.is_(None))
    if scope == "published":
        statement = statement.where(TransitRoute.published_revision_id == RouteRevision.id)
    if owner_id:
        statement = statement.where(RouteRevision.author_id == owner_id)
    if mode:
        statement = statement.where(RouteRevision.transport_mode == mode)
    if status:
        statement = statement.where(RouteRevision.status == status)
    if q:
        statement = statement.where(or_(RouteRevision.terminal_name.icontains(q, autoescape=True),
                                        RouteRevision.destination_name.icontains(q, autoescape=True),
                                        RouteRevision.subcity.icontains(q, autoescape=True)))
    cursor_scope = json.dumps((scope, owner_id, mode, status, q), separators=(",", ":"))
    items, next_cursor, has_more = paginate(db, statement, RouteRevision, PageQuery(limit, cursor, sort, cursor_scope))
    return {"items": items, "next_cursor": next_cursor, "has_more": has_more}
