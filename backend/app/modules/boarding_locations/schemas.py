from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

LocationKind = Literal["terminal", "designated_stop", "roadside"]


class Coordinates(BaseModel):
    model_config = ConfigDict(extra="forbid")
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)


class LocationView(Coordinates):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    name: str
    kind: LocationKind
    landmark: str
    road_side: Literal["left", "right"] | None
