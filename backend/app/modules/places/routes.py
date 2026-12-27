from typing import Annotated, Literal

from app.integrations.google_places.client import places_request
from app.modules.transit_routes.routes.dependencies import Reader
from fastapi import APIRouter, Query
from pydantic import BaseModel, Field

router = APIRouter(prefix="/places", tags=["Place search"])
SessionToken = Annotated[str, Field(pattern=r"^[a-zA-Z0-9_-]{20,64}$")]


class SearchInput(BaseModel):
    query: str = Field(min_length=2, max_length=120)
    session_token: SessionToken
    language: Literal["en", "am", "om"] = "en"


@router.post("/autocomplete")
async def autocomplete(body: SearchInput, _actor: Reader):
    result = await places_request(
        "POST",
        ":autocomplete",
        "suggestions.placePrediction.placeId,suggestions.placePrediction.text.text",
        body={
            "input": body.query,
            "languageCode": "en" if body.language == "om" else body.language,
            "includedRegionCodes": ["et"],
            "sessionToken": body.session_token,
            "locationBias": {
                "circle": {
                    "center": {"latitude": 9.03, "longitude": 38.74},
                    "radius": 24000,
                }
            },
        },
    )
    return {
        "items": [
            {"id": place["placeId"], "label": place["text"]["text"]}
            for item in result.get("suggestions", [])
            if (place := item.get("placePrediction"))
        ]
    }


@router.get("/details")
async def place_details(
    _actor: Reader,
    place_id: Annotated[str, Query(pattern=r"^[A-Za-z0-9_-]{1,255}$")],
    session_token: SessionToken,
):
    result = await places_request(
        "GET", "/" + place_id, "id,location", params={"sessionToken": session_token}
    )
    return result["location"]
