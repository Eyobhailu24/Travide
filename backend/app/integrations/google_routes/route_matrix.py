from collections.abc import AsyncIterator

from google.maps.routing_v2 import RouteMatrixElement, RoutesAsyncClient

from app.integrations.google_routes.waypoints import waypoint


async def walking_matrix(client: RoutesAsyncClient, origins: list[tuple[float, float]],
                         destinations: list[tuple[float, float]]) -> AsyncIterator[RouteMatrixElement]:
    if not origins or not destinations or len(origins) * len(destinations) > 100:
        raise ValueError("Shortlist no more than 100 walking comparisons per request.")
    stream = await client.compute_route_matrix(
        request={"origins": [{"waypoint": waypoint(*point)} for point in origins],
                 "destinations": [{"waypoint": waypoint(*point)} for point in destinations], "travel_mode": "WALK"},
        metadata=(("x-goog-fieldmask", "originIndex,destinationIndex,status,condition,distanceMeters,duration"),),
        timeout=7,
    )
    async for element in stream:
        yield element
