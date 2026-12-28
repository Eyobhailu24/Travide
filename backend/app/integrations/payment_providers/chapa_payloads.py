import ipaddress
import re
from decimal import Decimal
from urllib.parse import urlencode, urlparse

from app.core.problems import Problem


def public_https_origin(value):
    try:
        url = urlparse(value)
        host = (url.hostname or "").lower().rstrip(".")
        if (
            url.scheme != "https"
            or not host
            or url.username
            or url.password
            or url.query
            or url.fragment
            or url.path not in {"", "/"}
        ):
            return False
        if url.port is not None and not 1 <= url.port <= 65535:
            return False
        if host == "localhost" or host.endswith(
            (
                ".localhost",
                ".local",
                ".lan",
                ".home.arpa",
                ".internal",
                ".test",
                ".invalid",
                ".example",
            )
        ):
            return False
        try:
            return ipaddress.ip_address(host).is_global
        except ValueError:
            return "." in host
    except (ValueError, TypeError):
        return False


def chapa_phone(phone):
    cleaned = re.sub(r"[\s().-]", "", phone or "")
    match = re.fullmatch(r"(?:\+251|00251|251)([79][0-9]{8})", cleaned)
    return "0" + match[1] if match else cleaned


def checkout_payload(row, email, phone, display_name, cfg):
    email = email.strip()
    domain = email.rpartition("@")[2].lower()
    if (
        not domain
        or domain == "localhost"
        or domain.endswith((".example", ".invalid", ".test", ".localhost", ".local"))
    ):
        raise Problem(
            422,
            "checkout_contact_invalid",
            "This account uses a placeholder email. Update and verify your email in Personal details before paying.",
        )
    api_public = public_https_origin(cfg.public_api_origin)
    website_public = public_https_origin(cfg.website_origin)
    if cfg.app_env == "production" and not (api_public and website_public):
        raise Problem(
            503,
            "checkout_configuration_invalid",
            "Chapa needs public HTTPS payment URLs. Ask the administrator to check payment setup.",
        )
    body = {
        "amount": format(Decimal(row.amount_minor) / 100, ".2f"),
        "currency": "ETB",
        "email": email,
        "phone_number": chapa_phone(phone),
        "tx_ref": row.external_id,
    }
    names = display_name.split(maxsplit=1)
    if names:
        body["first_name"] = names[0]
    if len(names) > 1:
        body["last_name"] = names[1]
    # Localhost and LAN addresses cannot receive provider callbacks, and on an
    # iPhone a localhost return URL points to the phone. In development, omit
    # those optional links and verify when the user closes the checkout browser.
    if api_public:
        body["callback_url"] = (
            f"{cfg.public_api_origin.rstrip('/')}/api/v1/billing/chapa/callback/{row.external_id}"
        )
    if website_public:
        body["return_url"] = (
            f"{cfg.website_origin.rstrip('/')}/?{urlencode({'payment': row.external_id})}"
        )
    return body
