from google.api_core.client_options import ClientOptions
from google.maps.routing_v2 import RoutesAsyncClient

from app.core.config import settings


def create_google_routes() -> RoutesAsyncClient | None:
    key = settings().google_routes_api_key
    if not key:
        return None
    return RoutesAsyncClient(transport="grpc_asyncio", client_options=ClientOptions(api_key=key))
