from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.modules.boarding_locations.schemas import LocationView


class TransferDetails(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    distance_m: int = Field(ge=1, le=2000)
    duration_seconds: int | None = Field(default=None, ge=1, le=3600)
    instructions: str = Field(min_length=3, max_length=400)


class TransferInput(TransferDetails):
    from_location_id: UUID
    to_location_id: UUID


class TransferUpdate(TransferDetails):
    version: int = Field(ge=1)


class TransferView(TransferDetails):
    available: bool = True
    id: UUID
    from_location: LocationView
    to_location: LocationView
    version: int
