from collections import defaultdict
from datetime import UTC, datetime
from itertools import accumulate
from math import cos, radians

from sqlalchemy import func, literal_column, select, text
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.geo import distance_m
from app.core.problems import Problem
from app.modules.boarding_locations.models import BoardingLocation, RevisionBoardingPoint
from app.modules.boarding_locations.repository import published_locations
from app.modules.boarding_locations.schemas import LocationView
from app.modules.boarding_locations.transfer_models import TransferLink
from app.modules.journey_search.network import Candidate, Connection, Network, Position, RoutePattern
from app.modules.journey_search.schemas import JourneyEndpoint, JourneyRequest
from app.modules.journey_search.services.service_hours import reported_availability
from app.modules.transit_routes.models import RouteRevision, TransitRoute
from app.modules.transit_routes.schemas import RoutePoint, SegmentFare, ServiceWindow

MAX_NEARBY = 12


def position(location: LocationView) -> Position:
    return location.latitude, location.longitude


def nearby(db: Session, coordinate: Position, meters: int) -> list[Candidate]:
    latitude, longitude = coordinate
    statement = published_locations()
    if db.get_bind().dialect.name == "postgresql":
        point = literal_column("boarding_locations.location_point")
        anchor = func.ST_GeogFromText(f"SRID=4326;POINT({longitude} {latitude})")
        distance = func.ST_Distance(point, anchor)
        records = db.execute(statement.add_columns(distance).where(func.ST_DWithin(point, anchor, meters))
                             .order_by(distance, BoardingLocation.id).limit(MAX_NEARBY))
        return [Candidate(LocationView.model_validate(item), value) for item, value in records]
    latitude_range = meters / 110_540
    longitude_range = meters / (111_320 * max(.01, abs(cos(radians(latitude)))))
    rows = db.scalars(statement.where(BoardingLocation.latitude.between(latitude - latitude_range, latitude + latitude_range),
                                      BoardingLocation.longitude.between(longitude - longitude_range, longitude + longitude_range)))
    candidates = [Candidate(LocationView.model_validate(location), distance_m(coordinate, (location.latitude, location.longitude)))
                  for location in rows]
    return sorted((item for item in candidates if item.meters <= meters), key=lambda item: (item.meters, item.location.id))[:MAX_NEARBY]


def resolve(db: Session, endpoint: JourneyEndpoint, meters: int) -> tuple[Position, list[Candidate]]:
    if endpoint.location_id is not None:
        row = db.scalar(published_locations().where(BoardingLocation.id == str(endpoint.location_id)))
        if row is None:
            raise Problem(404, "boarding_location_not_found", "A selected boarding location is no longer active.")
        location = LocationView.model_validate(row)
        return position(location), [Candidate(location, 0)]
    assert endpoint.coordinates is not None
    coordinate = (endpoint.coordinates.latitude, endpoint.coordinates.longitude)
    return coordinate, nearby(db, coordinate, meters)


def load_patterns(db: Session, departure: datetime) -> list[RoutePattern]:
    revisions = list(db.scalars(select(RouteRevision)
                                .join(TransitRoute, TransitRoute.published_revision_id == RouteRevision.id)
                                .where(TransitRoute.archived_at.is_(None)).order_by(RouteRevision.id)))
    rows = db.execute(select(RevisionBoardingPoint.revision_id, RevisionBoardingPoint.point_index, BoardingLocation)
                      .select_from(RevisionBoardingPoint)
                      .join(TransitRoute, TransitRoute.published_revision_id == RevisionBoardingPoint.revision_id)
                      .join(BoardingLocation, BoardingLocation.id == RevisionBoardingPoint.location_id)
                      .where(TransitRoute.archived_at.is_(None))
                      .order_by(RevisionBoardingPoint.revision_id, RevisionBoardingPoint.point_index))
    stops = defaultdict(list)
    for revision_id, index, location in rows:
        stops[revision_id].append((index, LocationView.model_validate(location)))
    patterns = []
    for revision in revisions:
        if len(stops[revision.id]) < 2:
            continue
        shape = tuple(RoutePoint.model_validate(point) for point in revision.points)
        distances = (distance_m((start.latitude, start.longitude), (end.latitude, end.longitude))
                     for start, end in zip(shape, shape[1:]))
        segment_fares = [SegmentFare.model_validate(fare) for fare in revision.segment_fares]
        windows = [ServiceWindow.model_validate(window) for window in revision.service_windows]
        verified_at = revision.approved_at or revision.updated_at
        patterns.append(RoutePattern(
            route_id=revision.route_id, revision_id=revision.id, mode=revision.transport_mode,
            destination=revision.destination_name, shape=shape, stops=tuple(stops[revision.id]),
            cumulative_m=tuple(accumulate(distances, initial=0.0)),
            fares={(fare.boarding_index, fare.exit_index): fare for fare in segment_fares},
            full_fare=(revision.fare_min_minor, revision.fare_max_minor), service_windows=windows,
            availability=reported_availability(windows, departure),
            verified_at=verified_at.replace(tzinfo=UTC) if verified_at.tzinfo is None else verified_at,
        ))
    return patterns


def snapshot(request: JourneyRequest, departure: datetime) -> Network:
    with SessionLocal() as db:
        if db.get_bind().dialect.name == "postgresql":
            db.execute(text("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY"))
        else:
            # SQLite's legacy driver starts transactions for writes, not reads.
            db.connection().exec_driver_sql("BEGIN")
        origin, origins = resolve(db, request.origin, request.max_walk_m)
        destination, exits = resolve(db, request.destination, request.max_walk_m)
        patterns = load_patterns(db, departure) if origins and exits else []
        transfers = defaultdict(list)
        if patterns and request.max_transfers:
            active = {str(location.id) for pattern in patterns for _, location in pattern.stops}
            for link in db.scalars(select(TransferLink).where(TransferLink.archived_at.is_(None),
                                                            TransferLink.distance_m <= request.max_walk_m)
                                   .order_by(TransferLink.distance_m, TransferLink.id)):
                if link.from_location_id in active and link.to_location_id in active:
                    transfers[link.from_location_id].append(Connection(link.to_location_id, link.distance_m,
                                                                       link.duration_seconds, link.instructions))
    return Network(origins, exits, origin, destination, patterns, dict(transfers))
