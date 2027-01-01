from typing import Annotated, Literal
from urllib.parse import urlparse
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, model_validator

Color = Annotated[str, Field(pattern=r"^#[0-9a-fA-F]{6}$")]


class PublicSponsor(BaseModel):
    id: UUID
    title: str
    title_am: str
    title_om: str | None
    url: str | None
    image: str | None


class PublicSponsorPage(BaseModel):
    items: list[PublicSponsor]
    next_cursor: str | None
    has_more: bool


class Schedule(BaseModel):
    version: int | None = Field(default=None, ge=1)

    starts_at: AwareDatetime | None = None
    ends_at: AwareDatetime | None = None

    @model_validator(mode="after")
    def window(self):
        if self.starts_at and self.ends_at and self.starts_at >= self.ends_at:
            raise ValueError("End time must follow start time.")
        return self


class AdInput(Schedule):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    title: str = Field(min_length=2, max_length=80)
    title_am: str = Field(min_length=2, max_length=80)
    title_om: str | None = Field(default=None, min_length=2, max_length=80)
    destination_url: str | None = Field(default=None, max_length=512)
    photo_id: UUID | None = None

    @model_validator(mode="after")
    def link(self):
        if self.destination_url:
            url = urlparse(self.destination_url)
            if (
                url.scheme != "https"
                or not url.hostname
                or url.username
                or url.password
            ):
                raise ValueError("Use an HTTPS sponsor link.")
        return self


class ThemeInput(Schedule):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    label: str = Field(min_length=2, max_length=80)
    light_primary: Color
    dark_primary: Color
    effect: Literal["none", "snow", "leaves"] = "none"


class ContentCommand(BaseModel):
    version: int = Field(ge=1)


class ResetAppearance(BaseModel):
    version: int | None = Field(default=None, ge=1)
    active_id: UUID | None = None
