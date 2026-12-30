from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, field_validator


class AnnouncementInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    version: int | None = Field(default=None, ge=1)
    title: str = Field(min_length=2, max_length=120)
    title_am: str = Field(min_length=2, max_length=120)
    title_om: str | None = Field(default=None, min_length=2, max_length=120)
    body: str = Field(min_length=3, max_length=1000)
    body_am: str = Field(min_length=3, max_length=1000)
    body_om: str | None = Field(default=None, min_length=3, max_length=1000)
    destination_url: HttpUrl | None = None

    @field_validator("destination_url")
    @classmethod
    def short_url(cls, value):
        if value and len(str(value)) > 512:
            raise ValueError("Use a shorter destination URL.")
        return value


class PublishInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: int | None = Field(default=None, ge=1)
    scheduled_at: datetime | None = None

    @field_validator("scheduled_at")
    @classmethod
    def timezone_required(cls, value):
        if value and value.tzinfo is None:
            raise ValueError("Include a timezone.")
        return value


class DeviceInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    installation_id: UUID
    token: str = Field(
        pattern=r"^(?:Expo|Exponent)PushToken\[[A-Za-z0-9_-]+\]$", max_length=255
    )
    platform: Literal["ios", "android"]


class PreferenceInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    routes: bool
    announcements: bool
    account: bool
    email_routes: bool = True
    email_announcements: bool = True
    email_account: bool = True
