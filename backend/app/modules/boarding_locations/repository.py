from sqlalchemy import exists, or_, select

from app.modules.boarding_locations.models import BoardingLocation, LocationAlias, RevisionBoardingPoint
from app.modules.boarding_locations.terminal_models import TerminalListing
from app.modules.transit_routes.models import RouteRevision, TransitRoute


def published_locations():
    has_route = exists(
        select(RevisionBoardingPoint.location_id)
        .join(TransitRoute, TransitRoute.published_revision_id == RevisionBoardingPoint.revision_id)
        .where(RevisionBoardingPoint.location_id == BoardingLocation.id, TransitRoute.archived_at.is_(None))
    )
    has_terminal = exists(select(TerminalListing.id).where(TerminalListing.location_id == BoardingLocation.id,
                                                           TerminalListing.archived_at.is_(None)))
    return select(BoardingLocation).where(or_(has_route, has_terminal))


def filter_location_names(statement, term: str):
    aliases = (select(RevisionBoardingPoint.location_id)
               .join(TransitRoute, TransitRoute.published_revision_id == RevisionBoardingPoint.revision_id)
               .join(RouteRevision, RouteRevision.id == RevisionBoardingPoint.revision_id)
               .where(RevisionBoardingPoint.location_id == BoardingLocation.id, TransitRoute.archived_at.is_(None),
                      or_(RouteRevision.terminal_name.icontains(term, autoescape=True) & (RevisionBoardingPoint.point_index == 0),
                          RouteRevision.destination_name.icontains(term, autoescape=True) &
                          (RevisionBoardingPoint.point_index == select_max_index()))))
    local_aliases = select(LocationAlias.id).where(LocationAlias.location_id == BoardingLocation.id,
                                                   LocationAlias.name.icontains(term, autoescape=True))
    return statement.where(or_(BoardingLocation.name.icontains(term, autoescape=True),
                               BoardingLocation.landmark.icontains(term, autoescape=True), aliases.exists(), local_aliases.exists()))


def select_max_index():
    from sqlalchemy import func
    from sqlalchemy.orm import aliased

    point = aliased(RevisionBoardingPoint)
    return (select(func.max(point.point_index)).where(point.revision_id == RevisionBoardingPoint.revision_id)
            .correlate(RevisionBoardingPoint).scalar_subquery())
