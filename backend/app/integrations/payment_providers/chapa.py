from urllib.parse import urlparse

import httpx
from app.core.config import settings
from app.core.problems import Problem
from app.integrations.payment_providers.chapa_errors import initialization_problem
from app.integrations.payment_providers.chapa_payloads import checkout_payload
from app.modules.subscriptions.models import Subscription


def chapa_request(method: str, path: str, data: dict | None = None) -> dict:
    key = settings().chapa_secret_key
    if not key:
        raise Problem(
            503, "checkout_unavailable", "Web checkout has not been configured."
        )
    try:
        response = httpx.request(
            method,
            "https://api.chapa.co/v1/transaction/" + path,
            json=data,
            headers={"Authorization": f"Bearer {key}"},
            timeout=12,
        )
        response.raise_for_status()
        result = response.json()
        if not isinstance(result, dict):
            raise ValueError("Invalid payment response")
        return result
    except httpx.HTTPStatusError as error:
        if path == "initialize" and error.response.status_code in {400, 401, 403, 422}:
            try:
                payload = error.response.json()
            except ValueError:
                payload = None
            raise initialization_problem(error.response.status_code, payload) from None
        raise Problem(
            503, "checkout_unavailable", "Web checkout is temporarily unavailable."
        ) from None
    except (httpx.HTTPError, ValueError):
        raise Problem(
            503, "checkout_unavailable", "Web checkout is temporarily unavailable."
        ) from None


def initialize(
    row: Subscription, email: str, phone: str, display_name: str = ""
) -> str:
    cfg = settings()
    body = checkout_payload(row, email, phone, display_name, cfg)
    result = chapa_request("POST", "initialize", body)
    if result.get("status") in ("failed", "error"):
        raise initialization_problem(None, result)
    data = result.get("data")
    checkout = data.get("checkout_url", "") if isinstance(data, dict) else ""
    if not isinstance(checkout, str):
        raise Problem(
            503, "checkout_unavailable", "The payment provider couldn't open checkout."
        )
    location = urlparse(checkout)
    if (
        result.get("status") != "success"
        or location.scheme != "https"
        or not location.hostname
        or location.username
        or location.password
        or not (
            location.hostname == "chapa.co" or location.hostname.endswith(".chapa.co")
        )
    ):
        raise Problem(
            503, "checkout_unavailable", "The payment provider couldn't open checkout."
        )
    return checkout
