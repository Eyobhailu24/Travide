import asyncio
import logging
from dataclasses import dataclass

from google.api_core.exceptions import GoogleAPICallError, RetryError
from google.maps.routing_v2 import RouteMatrixElementCondition, RoutesAsyncClient

from app.integrations.google_routes.route_matrix import walking_matrix
from app.modules.journey_search.network import Candidate, Network, Position
from app.modules.journey_search.schemas import Coordinates, Journey, WalkLeg
from app.modules.journey_search.services.plan import DraftJourney, itinerary

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class WalkingEstimate:
    meters: int | None
    seconds: int | None
    has_route: bool


def coordinate(candidate: Candidate) -> Position:
    return candidate.location.latitude, candidate.location.longitude


async def estimates(client: RoutesAsyncClient | None, candidates: list[Candidate], anchor: Position,
                    *, access: bool) -> dict[str, WalkingEstimate]:
    if client is None or not candidates:
        return {}
    points = [coordinate(candidate) for candidate in candidates]
    matrix = walking_matrix(client, [anchor] if access else points, points if access else [anchor])
    results = {}
    try:
        async for element in matrix:
            index = element.destination_index if access else element.origin_index
            if not 0 <= index < len(candidates) or element.status.code:
                continue
            key = str(candidates[index].location.id)
            if element.condition == RouteMatrixElementCondition.ROUTE_EXISTS:
                results[key] = WalkingEstimate(element.distance_meters, round(element.duration.total_seconds()), True)
            elif element.condition == RouteMatrixElementCondition.ROUTE_NOT_FOUND:
                results[key] = WalkingEstimate(None, None, False)
    except (GoogleAPICallError, RetryError, TimeoutError) as error:
        logger.warning("Google walking batch unavailable: %s", type(error).__name__)
    return results


def shortest_endpoints(drafts: list[DraftJourney], *, access: bool) -> list[Candidate]:
    unique = {}
    for item in drafts:
        candidate = item.access if access else item.egress
        if candidate.meters >= 1:
            unique.setdefault(candidate.location.id, candidate)
    return list(unique.values())


def walk_leg(candidate: Candidate, anchor: Position, result: WalkingEstimate | None, *, access: bool) -> WalkLeg | None:
    if candidate.meters < 1:
        return None
    lookup = Coordinates(latitude=anchor[0], longitude=anchor[1])
    point = Coordinates(latitude=candidate.location.latitude, longitude=candidate.location.longitude)
    return WalkLeg(purpose="access" if access else "egress", origin=lookup if access else point,
                   destination=point if access else lookup, distance_m=result.meters if result else None,
                   duration_seconds=result.seconds if result else None, verification="google" if result else "unavailable")


async def collect_journeys(client: RoutesAsyncClient | None, network: Network, drafts: list[DraftJourney],
                           max_walk_m: int) -> list[Journey]:
    start, end = await asyncio.gather(
        estimates(client, shortest_endpoints(drafts, access=True), network.origin, access=True),
        estimates(client, shortest_endpoints(drafts, access=False), network.destination, access=False),
    )
    ranked = []
    for draft in drafts:
        first = start.get(str(draft.access.location.id))
        last = end.get(str(draft.egress.location.id))
        if any(estimate is not None and (not estimate.has_route or (estimate.meters or 0) > max_walk_m)
               for estimate in (first, last)):
            continue
        access = walk_leg(draft.access, network.origin, first, access=True)
        egress = walk_leg(draft.egress, network.destination, last, access=False)
        cost = draft.score
        for candidate, estimate in ((draft.access, first), (draft.egress, last)):
            if estimate and estimate.meters is not None:
                cost += (estimate.meters - candidate.meters) * 2
            elif candidate.meters >= 1:
                cost += 250
        legs = ([access] if access else []) + list(draft.legs) + ([egress] if egress else [])
        ranked.append((cost, draft.route_keys, legs))

    used = set()
    results = []
    for _, keys, legs in sorted(ranked, key=lambda item: item[0]):
        if keys not in used:
            results.append(itinerary(legs))
            used.add(keys)
        if len(results) == 4:
            break
    return results
