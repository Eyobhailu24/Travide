from calendar import monthrange
from decimal import Decimal, InvalidOperation
from urllib.parse import urlencode, urlparse

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import utc_now
from app.core.problems import Problem
from app.modules.subscriptions.models import Subscription


def chapa_request(method: str, path: str, data: dict | None = None) -> dict:
    key = settings().chapa_secret_key
    if not key:
        raise Problem(503, "checkout_unavailable", "Web checkout has not been configured.")
    try:
        response = httpx.request(method, "https://api.chapa.co/v1/transaction/" + path, json=data,
                                 headers={"Authorization": f"Bearer {key}"}, timeout=12)
        response.raise_for_status()
        return response.json()
    except (httpx.HTTPError, ValueError):
        raise Problem(503, "checkout_unavailable", "Web checkout is temporarily unavailable.") from None


def initialize(row: Subscription, email: str, phone: str) -> str:
    cfg = settings()
    body = {"amount": str(Decimal(row.amount_minor) / 100), "currency": "ETB", "email": email,
            "phone_number": phone, "tx_ref": row.external_id,
            "callback_url": f"{cfg.public_api_origin}/api/v1/billing/chapa/callback/{row.external_id}",
            "return_url": f"{cfg.website_origin}/ride?{urlencode({'payment': row.external_id})}"}
    result = chapa_request("POST", "initialize", body)
    checkout = result.get("data", {}).get("checkout_url", "")
    location = urlparse(checkout)
    if result.get("status") != "success" or location.scheme != "https" or not location.hostname or not (
        location.hostname == "chapa.co" or location.hostname.endswith(".chapa.co")
    ):
        raise Problem(503, "checkout_unavailable", "The payment provider couldn't open checkout.")
    return checkout


def verify_chapa(db: Session, reference: str, account_id: str | None = None) -> Subscription:
    query = select(Subscription).where(Subscription.external_id == reference, Subscription.provider == "chapa")
    row = db.scalar(query)
    if row is None or (account_id and row.account_id != account_id):
        raise Problem(404, "checkout_not_found", "Payment not found.")
    result = chapa_request("GET", f"verify/{reference}").get("data") or {}
    row = db.scalar(query.with_for_update().execution_options(populate_existing=True))
    try:
        matches = (result.get("tx_ref") == reference and result.get("currency") == row.currency and
                   Decimal(str(result.get("amount"))) == Decimal(row.amount_minor) / 100)
    except (InvalidOperation, ValueError, TypeError):
        matches = False
    if not matches:
        return row
    if result.get("status") == "success" and row.verified_at is None:
        # Serialize two separately paid orders for the same account before extending access.
        from app.modules.accounts.models import Account
        db.scalar(select(Account).where(Account.id == row.account_id).with_for_update())
        now = utc_now()
        current = db.scalar(select(Subscription).where(Subscription.account_id == row.account_id,
                            Subscription.status == "active", Subscription.valid_until > now)
                            .order_by(Subscription.valid_until.desc()).limit(1))
        end = current.valid_until if current else now
        year, month = (end.year + 1, 1) if end.month == 12 else (end.year, end.month + 1)
        row.valid_until = end.replace(year=year, month=month, day=min(end.day, monthrange(year, month)[1]))
        row.status = "active"
        row.verified_at = now
        row.updated_at = now
    elif result.get("status") in {"refunded", "reversed", "chargeback"} and row.verified_at:
        row.status = "refunded"
        row.updated_at = utc_now()
    db.commit()
    return row
