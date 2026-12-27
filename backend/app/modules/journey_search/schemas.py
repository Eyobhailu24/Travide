from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, model_validator

from app.modules.boarding_locations.schemas import Coordinates, LocationView
from app.modules.transit_routes.schemas import Mode, RoutePoint, ServiceWindow

Availability = Literal["within_reported_hours", "outside_reported_hours", "hours_unknown"]


class JourneyEndpoint(BaseModel):
    model_config = ConfigDict(extra="forbid")
    location_id: UUID | None = None
    coordinates: Coordinates | None = None

    @model_validator(mode="after")
    def select_one(self):
        if (self.location_id is None) == (self.coordinates is None):
            raise ValueError("Choose a saved boarding location or enter coordinates.")
        return self


class JourneyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    origin: JourneyEndpoint
    destination: JourneyEndpoint
    depart_at: AwareDatetime | None = None
    max_transfers: int = Field(default=3, ge=0, le=4)
    max_walk_m: int = Field(default=800, ge=100, le=1500)


class FareEstimate(BaseModel):
    currency: Literal["ETB"] = "ETB"
    min_minor: int
    max_minor: int


class WalkLeg(BaseModel):
    kind: Literal["walk"] = "walk"
    purpose: Literal["access", "transfer", "egress"]
    origin: Coordinates
    destination: Coordinates
    distance_m: int | None = None
    duration_seconds: int | None = None
    verification: Literal["google", "field_verified", "unavailable"]
    instructions: str | None = None


class RideLeg(BaseModel):
    kind: Literal["ride"] = "ride"
    route_id: UUID
    revision_id: UUID
    transport_mode: Mode
    route_destination: str
    board: LocationView
    exit: LocationView
    points: list[RoutePoint]
    fare: FareEstimate | None
    reported_availability: Availability
    service_windows: list[ServiceWindow]
    verified_at: datetime


class Journey(BaseModel):
    transfers: int
    total_fare: FareEstimate | None
    legs: list[WalkLeg | RideLeg]


class JourneyResult(BaseModel):
    items: list[Journey]
    departure_in_addis: datetime
    reason: Literal["no_boarding_near_origin", "no_boarding_near_destination", "no_verified_connection", "same_location"] | None = None
