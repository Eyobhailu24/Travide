from datetime import UTC, datetime, time
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_serializer, model_validator

Mode = Literal["minibus", "bus"]
RevisionStatus = Literal["draft", "pending", "changes_requested", "approved", "discarded"]


class RoutePoint(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)
    kind: Literal["terminal", "designated_stop", "roadside", "waypoint"]
    name: str = Field(default="", max_length=120)
    landmark: str = Field(default="", max_length=200)
    road_side: Literal["left", "right"] | None = None
    boarding_location_id: UUID | None = None

    @model_validator(mode="after")
    def validate_boarding(self):
        if self.kind != "waypoint" and not self.name:
            raise ValueError("Boarding locations need a name.")
        if self.kind == "roadside" and (not self.road_side or not self.landmark):
            raise ValueError("Roadside points need a landmark and the side of the road.")
        if self.kind == "waypoint" and self.boarding_location_id is not None:
            raise ValueError("A waypoint cannot refer to a boarding location.")
        return self


class ServiceWindow(BaseModel):
    model_config = ConfigDict(extra="forbid")
    days: list[Literal["mon", "tue", "wed", "thu", "fri", "sat", "sun"]] = Field(min_length=1, max_length=7)
    opens: time
    closes: time

    @model_validator(mode="after")
    def validate_window(self):
        if self.opens.tzinfo or self.closes.tzinfo or self.opens == self.closes:
            raise ValueError("Use distinct opening and closing times in Addis Ababa local time.")
        if len(set(self.days)) != len(self.days):
            raise ValueError("Each service day can appear once in a window.")
        return self


class SegmentFare(BaseModel):
    model_config = ConfigDict(extra="forbid")
    boarding_index: int = Field(ge=0, lt=300)
    exit_index: int = Field(ge=1, lt=300)
    fare_min_minor: int = Field(ge=0, le=2_000_000)
    fare_max_minor: int | None = Field(default=None, ge=0, le=2_000_000)


class RouteDraft(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    transport_mode: Mode
    terminal_name: str = Field(min_length=2, max_length=120)
    destination_name: str = Field(min_length=2, max_length=120)
    subcity: str = Field(min_length=2, max_length=80)
    points: list[RoutePoint] = Field(min_length=2, max_length=300)
    service_windows: list[ServiceWindow] = Field(default_factory=list, max_length=16)
    fare_min_minor: int | None = Field(default=None, ge=0, le=2_000_000)
    fare_max_minor: int | None = Field(default=None, ge=0, le=2_000_000)
    segment_fares: list[SegmentFare] = Field(default_factory=list, max_length=100)
    notes: str = Field(default="", max_length=1500)
    photo_id: UUID | None = None

    @model_validator(mode="after")
    def validate_route(self):
        if self.points[0].kind != "terminal" or self.points[-1].kind == "waypoint":
            raise ValueError("Start at a terminal and end at a boarding or drop-off location.")
        if self.transport_mode == "bus" and any(point.kind == "roadside" for point in self.points):
            raise ValueError("Buses use designated stops and terminals.")
        if len({(point.latitude, point.longitude) for point in self.points}) < 2:
            raise ValueError("Add at least two distinct route points.")
        if self.fare_max_minor is not None and (
            self.fare_min_minor is None or self.fare_max_minor < self.fare_min_minor
        ):
            raise ValueError("The maximum fare must be at least the minimum fare.")
        seen_fares = set()
        for fare in self.segment_fares:
            pair = (fare.boarding_index, fare.exit_index)
            if (not 0 <= fare.boarding_index < fare.exit_index < len(self.points)
                    or any(self.points[index].kind == "waypoint" for index in pair)
                    or pair in seen_fares):
                raise ValueError("Each segment fare needs a unique pair of boarding points in route order.")
            if fare.fare_max_minor is not None and fare.fare_max_minor < fare.fare_min_minor:
                raise ValueError("The maximum segment fare must be at least the minimum fare.")
            seen_fares.add(pair)
        return self


class RoutePatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: int = Field(ge=1)
    transport_mode: Mode | None = None
    terminal_name: str | None = None
    destination_name: str | None = None
    subcity: str | None = None
    points: list[RoutePoint] | None = None
    service_windows: list[ServiceWindow] | None = None
    fare_min_minor: int | None = None
    fare_max_minor: int | None = None
    segment_fares: list[SegmentFare] | None = None
    notes: str | None = None
    photo_id: UUID | None = None


class VersionInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: int = Field(ge=1)


class ReviewInput(VersionInput):
    note: str = Field(min_length=3, max_length=1500)
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class PublicRoute(RouteDraft):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    route_id: UUID
    approved_at: datetime | None

    @field_serializer("approved_at")
    def serialize_time(self, value: datetime | None):
        return value.replace(tzinfo=UTC).isoformat() if value and not value.tzinfo else value


class RevisionView(PublicRoute):
    author_id: UUID
    status: RevisionStatus
    version: int
    review_note: str | None
    created_at: datetime
    updated_at: datetime

    @field_serializer("created_at", "updated_at")
    def serialize_revision_times(self, value: datetime):
        return value.replace(tzinfo=UTC).isoformat() if not value.tzinfo else value


class Page[T](BaseModel):
    items: list[T]
    next_cursor: str | None
    has_more: bool
