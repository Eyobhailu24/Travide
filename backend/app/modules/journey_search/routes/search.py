from collections import OrderedDict, deque
from time import monotonic

from fastapi import APIRouter, Request
from google.api_core.exceptions import GoogleAPICallError, RetryError
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool

from app.core.database import utc_now
from app.core.geo import distance_m
from app.core.problems import Problem
from app.integrations.google_routes.walking_directions import walking_directions
from app.modules.boarding_locations.schemas import Coordinates
from app.modules.journey_search.repository import snapshot
from app.modules.journey_search.schemas import JourneyRequest, JourneyResult
from app.modules.journey_search.services.plan import find_journeys
from app.modules.journey_search.services.service_hours import ADDIS_ZONE
from app.modules.journey_search.services.walking import collect_journeys
from app.modules.transit_routes.routes.dependencies import Reader

router = APIRouter(prefix="/journeys", tags=["Journey search"])
attempts_by_account: OrderedDict[str, deque[float]] = OrderedDict()


def limit_searches(account_id: str) -> None:
    attempts = attempts_by_account.setdefault(account_id, deque())
    attempts_by_account.move_to_end(account_id)
    if len(attempts_by_account) > 5000:
        attempts_by_account.popitem(last=False)
    now = monotonic()
    while attempts and attempts[0] < now - 60:
        attempts.popleft()
    if len(attempts) >= 20:
        raise Problem(429, "journey_search_rate_limit", "Wait a moment before searching again.")
    attempts.append(now)


@router.post("/search", response_model=JourneyResult)
async def search(body: JourneyRequest, request: Request, actor: Reader):
    limit_searches(actor.account.id)
    departure = (body.depart_at or utc_now()).astimezone(ADDIS_ZONE)
    network = await run_in_threadpool(snapshot, body, departure)
    if distance_m(network.origin, network.destination) < 1:
        return JourneyResult(items=[], departure_in_addis=departure, reason="same_location")
    if not network.origins:
        return JourneyResult(items=[], departure_in_addis=departure, reason="no_boarding_near_origin")
    if not network.exits:
        return JourneyResult(items=[], departure_in_addis=departure, reason="no_boarding_near_destination")
    drafts = await run_in_threadpool(find_journeys, network, body.max_transfers)
    items = await collect_journeys(request.app.state.google_routes, network, drafts, body.max_walk_m)
    return JourneyResult(items=items, departure_in_addis=departure, reason=None if items else "no_verified_connection")


class WalkingRequest(BaseModel):
    origin: Coordinates
    destination: Coordinates


@router.post("/walking-directions")
async def walk(body: WalkingRequest, request: Request, actor: Reader):
    limit_searches(actor.account.id)
    origin = (body.origin.latitude, body.origin.longitude)
    destination = (body.destination.latitude, body.destination.longitude)
    if distance_m(origin, destination) > 3000:
        raise Problem(422, "walk_too_far", "Choose a walking leg near the boarding point.")
    client = request.app.state.google_routes
    if client is None:
        return {"encoded_polyline": None}
    try:
        result = await walking_directions(client, origin, destination)
    except (GoogleAPICallError, RetryError, TimeoutError):
        return {"encoded_polyline": None}
    return {"encoded_polyline": result.routes[0].polyline.encoded_polyline if result.routes else None}
