from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class PlanInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=2, max_length=80)
    name_am: str | None = Field(default=None, min_length=2, max_length=80)
    name_om: str | None = Field(default=None, min_length=2, max_length=80)
    default_minor: int = Field(ge=100, le=20_000_000)
    chapa_enabled: bool = True
    android_product: str | None = Field(default=None, max_length=120)
    android_offer: str | None = Field(default=None, max_length=120)
    ios_product: str | None = Field(default=None, max_length=120)
    android_price_label: str | None = Field(default=None, max_length=60)
    ios_price_label: str | None = Field(default=None, max_length=60)


class PlanUpdate(PlanInput):
    version: int = Field(ge=1)


class PlanCommand(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: int = Field(ge=1)


class CheckoutInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    plan_id: str = Field(pattern=r"^[a-zA-Z0-9_-]{1,20}$")
    plan_version: int = Field(ge=1)
    idempotency_key: UUID


PlanStatus = Literal["draft", "published", "archived"]
