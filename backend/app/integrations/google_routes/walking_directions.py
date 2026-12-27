from google.maps.routing_v2 import RoutesAsyncClient

from app.integrations.google_routes.waypoints import waypoint


async def walking_directions(client: RoutesAsyncClient, origin: tuple[float, float], destination: tuple[float, float]):
    return await client.compute_routes(
        request={"origin": waypoint(*origin), "destination": waypoint(*destination), "travel_mode": "WALK"},
        metadata=(("x-goog-fieldmask", "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline"),),
        timeout=5,
    )
