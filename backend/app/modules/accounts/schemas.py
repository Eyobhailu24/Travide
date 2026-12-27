from pydantic import BaseModel, ConfigDict, Field


class LoginInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=256)


class AccountView(BaseModel):
    id: str
    email: str
    display_name: str
    permissions: list[str]
    locale: str = "en"


class LoginResponse(BaseModel):
    access_token: str
    account: AccountView
    staff_confirmation_required: bool = False


class StaffCode(BaseModel):
    code: str = Field(pattern=r"^[0-9]{6}$")
