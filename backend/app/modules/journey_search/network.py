from dataclasses import dataclass
from datetime import datetime

from app.modules.boarding_locations.schemas import LocationView
from app.modules.journey_search.schemas import Availability
from app.modules.transit_routes.schemas import Mode, RoutePoint, SegmentFare, ServiceWindow

Position = tuple[float, float]


@dataclass(frozen=True)
class RoutePattern:
    route_id: str
    revision_id: str
    mode: Mode
    destination: str
    shape: tuple[RoutePoint, ...]
    stops: tuple[tuple[int, LocationView], ...]
    cumulative_m: tuple[float, ...]
    fares: dict[tuple[int, int], SegmentFare]
    full_fare: tuple[int | None, int | None]
    service_windows: list[ServiceWindow]
    availability: Availability
    verified_at: datetime


@dataclass(frozen=True)
class Connection:
    to_location: str
    meters: int
    seconds: int | None
    instructions: str


@dataclass(frozen=True)
class Candidate:
    location: LocationView
    meters: float


@dataclass(frozen=True)
class Network:
    origins: list[Candidate]
    exits: list[Candidate]
    origin: Position
    destination: Position
    patterns: list[RoutePattern]
    transfers: dict[str, list[Connection]]
