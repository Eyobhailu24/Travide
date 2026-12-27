import httpx

from app.core.config import settings
from app.core.problems import Problem

BASE = "https://places.googleapis.com/v1/places"


async def places_request(method: str, suffix: str, fields: str, *, params=None, body=None):
    key = settings().google_places_api_key
    if not key:
        raise Problem(503, "places_unavailable", "Address search is unavailable. Search a saved stop or use a map pin.")
    try:
        async with httpx.AsyncClient(timeout=5) as client:
            response = await client.request(method, f"{BASE}{suffix}", params=params, json=body,
                                            headers={"X-Goog-Api-Key": key, "X-Goog-FieldMask": fields})
            response.raise_for_status()
            return response.json()
    except (httpx.HTTPError, ValueError):
        raise Problem(503, "places_unavailable", "Address search is temporarily unavailable.") from None
