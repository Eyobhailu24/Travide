from collections import defaultdict
from dataclasses import dataclass
from heapq import heappop, heappush
from itertools import count

from app.modules.journey_search.network import Candidate, Connection, Network, RoutePattern
from app.modules.journey_search.schemas import FareEstimate, Journey, RideLeg, WalkLeg
from app.modules.boarding_locations.schemas import Coordinates, LocationView

MAX_EXPANSIONS = 40_000
MAX_DRAFTS = 24
HOUR_PENALTY = {"within_reported_hours": 0, "hours_unknown": 200, "outside_reported_hours": 2600}


@dataclass(frozen=True)
class DraftJourney:
    score: float
    access: Candidate
    egress: Candidate
    legs: tuple[RideLeg | WalkLeg, ...]

    @property
    def route_keys(self) -> tuple[str, ...]:
        return tuple(str(leg.route_id) for leg in self.legs if isinstance(leg, RideLeg))


@dataclass(frozen=True)
class RideChoice:
    pattern: RoutePattern
    start: tuple[int, LocationView]
    end: tuple[int, LocationView]


@dataclass(frozen=True)
class TransferChoice:
    origin: LocationView
    destination: LocationView
    link: Connection


@dataclass(frozen=True)
class State:
    at: LocationView
    cost: float
    origin: Candidate
    route_keys: tuple[str, ...] = ()
    steps: tuple[RideChoice | TransferChoice, ...] = ()


def as_coordinates(location: LocationView) -> Coordinates:
    return Coordinates(latitude=location.latitude, longitude=location.longitude)


def public_leg(choice: RideChoice | TransferChoice) -> RideLeg | WalkLeg:
    if isinstance(choice, TransferChoice):
        return WalkLeg(purpose="transfer", origin=as_coordinates(choice.origin), destination=as_coordinates(choice.destination),
                       distance_m=choice.link.meters, duration_seconds=choice.link.seconds,
                       verification="field_verified", instructions=choice.link.instructions)
    pattern = choice.pattern
    begin, board = choice.start
    end, exit = choice.end
    segment_fare = pattern.fares.get((begin, end))
    if segment_fare:
        low, high = segment_fare.fare_min_minor, segment_fare.fare_max_minor
    elif (begin, end) == (0, len(pattern.shape) - 1):
        low, high = pattern.full_fare
    else:
        low, high = None, None
    fare = None if low is None else FareEstimate(min_minor=low, max_minor=high if high is not None else low)
    return RideLeg(route_id=pattern.route_id, revision_id=pattern.revision_id, transport_mode=pattern.mode,
                   route_destination=pattern.destination, board=board, exit=exit, points=list(pattern.shape[begin:end + 1]),
                   fare=fare, reported_availability=pattern.availability, service_windows=pattern.service_windows,
                   verified_at=pattern.verified_at)


def amount(legs: list[RideLeg | WalkLeg]) -> FareEstimate | None:
    fares = [leg.fare for leg in legs if isinstance(leg, RideLeg)]
    if any(fare is None for fare in fares):
        return None
    return FareEstimate(min_minor=sum(fare.min_minor for fare in fares), max_minor=sum(fare.max_minor for fare in fares))


def find_journeys(network: Network, max_transfers: int) -> list[DraftJourney]:
    entries = defaultdict(list)
    locations = {}
    for pattern in network.patterns:
        for index, (_, place) in enumerate(pattern.stops):
            locations[str(place.id)] = place
            if index < len(pattern.stops) - 1:
                entries[str(place.id)].append((pattern, index))
    destinations = {str(candidate.location.id): candidate for candidate in network.exits}
    queue = []
    sequence = count()
    best_cost = {}
    results = []
    expanded = 0

    def enqueue(state: State) -> None:
        key = (state.at.id, state.route_keys, state.origin.location.id)
        if state.cost < best_cost.get(key, float("inf")):
            best_cost[key] = state.cost
            heappush(queue, (state.cost, next(sequence), state))

    for source in network.origins:
        enqueue(State(source.location, source.meters * 2, source))

    while queue:
        cost, _, state = heappop(queue)
        if cost != best_cost[(state.at.id, state.route_keys, state.origin.location.id)]:
            continue
        if state.route_keys and (exit := destinations.get(str(state.at.id))):
            results.append((cost + exit.meters * 2, state, exit))
        if len(state.route_keys) >= max_transfers + 1 or expanded >= MAX_EXPANSIONS:
            continue
        options = [(str(state.at.id), None)]
        if state.route_keys:
            options += [(link.to_location, link) for link in network.transfers.get(str(state.at.id), ())]
        for chosen_id, link in options:
            if expanded >= MAX_EXPANSIONS:
                break
            for pattern, index in entries.get(chosen_id, ()):
                if expanded >= MAX_EXPANSIONS:
                    break
                if pattern.route_id in state.route_keys:
                    continue
                start = pattern.stops[index]
                steps = state.steps
                if link:
                    steps = (*steps, TransferChoice(state.at, locations[chosen_id], link))
                boarding_cost = cost + 400 + HOUR_PENALTY[pattern.availability] + (link.meters * 2 if link else 0)
                for end in pattern.stops[index + 1:]:
                    expanded += 1
                    if expanded > MAX_EXPANSIONS:
                        break
                    if start[1].id == end[1].id:
                        continue
                    ride_metres = pattern.cumulative_m[end[0]] - pattern.cumulative_m[start[0]]
                    enqueue(State(end[1], boarding_cost + ride_metres * .3, state.origin,
                                  (*state.route_keys, pattern.route_id), (*steps, RideChoice(pattern, start, end))))

    # Preserve alternatives for a route sequence when different boarding points could have different walking access.
    retained = defaultdict(int)
    shortlist = []
    for score, state, exit in sorted(results, key=lambda result: result[0]):
        if retained[state.route_keys] == 3:
            continue
        retained[state.route_keys] += 1
        shortlist.append(DraftJourney(score, state.origin, exit, tuple(public_leg(choice) for choice in state.steps)))
        if len(shortlist) == MAX_DRAFTS:
            break
    return shortlist


def itinerary(legs: list[RideLeg | WalkLeg]) -> Journey:
    return Journey(transfers=sum(isinstance(leg, RideLeg) for leg in legs) - 1, total_fare=amount(legs), legs=legs)
