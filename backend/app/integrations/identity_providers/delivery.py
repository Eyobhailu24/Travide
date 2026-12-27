from pathlib import Path
from smtplib import SMTPException

import httpx
from app.core.config import settings
from app.core.problems import Problem


def local_code(channel: str, destination: str, code: str) -> None:
    if settings().app_env != "development":
        raise Problem(
            503, "verification_unavailable", "Verification delivery is unavailable."
        )
    file = Path(".data/verification.txt")
    file.parent.mkdir(parents=True, exist_ok=True)
    with file.open("a", encoding="utf8") as out:
        out.write(f"{channel} {destination} {code}\n")


def email_code(destination: str, code: str, locale: str = "en") -> None:
    cfg = settings()
    if not cfg.smtp_host or not cfg.smtp_from:
        return local_code("email", destination, code)
    from app.integrations.email.client import MailClient
    from app.integrations.email.templates import COPY, render_email

    title = COPY.get(locale, COPY["en"])["code"]
    text, html = render_email(
        title=title,
        body="",
        locale=locale,
        code=code,
        brand_origin=cfg.website_origin.rstrip("/"),
    )
    try:
        with MailClient() as client:
            client.send(destination=destination, subject=title, text=text, html=html)
    except (OSError, SMTPException):
        raise Problem(
            503, "verification_unavailable", "Couldn't deliver the verification code."
        ) from None


def phone_delivery_configured() -> bool:
    cfg = settings()
    return bool(
        cfg.twilio_account_sid
        and cfg.twilio_auth_token
        and cfg.twilio_verify_service_sid
    )


def phone_verification(destination: str, code: str | None = None) -> bool:
    cfg = settings()
    if not phone_delivery_configured():
        raise Problem(
            503, "verification_unavailable", "SMS verification is unavailable."
        )
    resource = "VerificationCheck" if code is not None else "Verifications"
    payload = (
        {"To": destination, "Code": code}
        if code is not None
        else {"To": destination, "Channel": "sms"}
    )
    try:
        response = httpx.post(
            f"https://verify.twilio.com/v2/Services/{cfg.twilio_verify_service_sid}/{resource}",
            data=payload,
            auth=(cfg.twilio_account_sid, cfg.twilio_auth_token),
            timeout=10,
        )
        if code is not None and response.status_code in (400, 404):
            return False
        response.raise_for_status()
        return response.json().get("status") == (
            "approved" if code is not None else "pending"
        )
    except (httpx.HTTPError, ValueError):
        raise Problem(
            503,
            "verification_unavailable",
            "SMS verification is temporarily unavailable.",
        ) from None
