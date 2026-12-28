from typing import Annotated

from app.api.dependencies import CurrentActor, Db
from app.modules.subscriptions.schemas import CheckoutInput
from app.modules.subscriptions.service import access_state
from app.modules.subscriptions.services.checkouts import (
    begin_checkout,
    checkout_view,
    close_checkout,
    current_checkout,
    verify_chapa,
)
from fastapi import APIRouter, Path
from pydantic import BaseModel, Field

router = APIRouter(prefix="/billing", tags=["Chapa checkout"])


class Reference(BaseModel):
    reference: str = Field(pattern=r"^[0-9a-f]{32}$")


@router.post("/web-checkout")
def create_checkout(body: CheckoutInput, db: Db, actor: CurrentActor):
    return begin_checkout(db, actor, body)


@router.get("/checkouts/current")
def pending_checkout(db: Db, actor: CurrentActor):
    row = current_checkout(db, actor)
    return {"checkout": checkout_view(row) if row else None}


@router.post("/web-checkout/verify")
def confirm_checkout(body: Reference, db: Db, actor: CurrentActor):
    row = verify_chapa(db, body.reference, actor.account.id)
    return {"access": access_state(db, actor), "checkout": checkout_view(row)}


@router.post("/checkouts/{reference}/cancel")
def cancel_checkout(
    reference: Annotated[str, Path(pattern=r"^[0-9a-f]{32}$")],
    db: Db,
    actor: CurrentActor,
):
    return checkout_view(close_checkout(db, actor, reference))
