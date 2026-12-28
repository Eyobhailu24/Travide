from dataclasses import dataclass
from typing import Literal, get_args
from urllib.parse import urlencode

import httpx
import jwt
from app.core.config import settings
from app.core.problems import Problem

SocialProvider = Literal["google", "facebook", "telegram"]
SUPPORTED_PROVIDERS = get_args(SocialProvider)


@dataclass(frozen=True)
class Provider:
    client_id: str
    secret: str
    authorization: str
    token: str
    issuer: str
    jwks: str
    scope: str


def provider_settings(name: str) -> Provider:
    if name not in SUPPORTED_PROVIDERS:
        raise Problem(
            503, "provider_unavailable", "This sign-in provider is not supported."
        )
    cfg = settings()
    if name == "google" and cfg.google_client_id and cfg.google_client_secret:
        return Provider(
            cfg.google_client_id,
            cfg.google_client_secret,
            "https://accounts.google.com/o/oauth2/v2/auth",
            "https://oauth2.googleapis.com/token",
            "https://accounts.google.com",
            "https://www.googleapis.com/oauth2/v3/certs",
            "openid email profile",
        )
    if name == "telegram" and cfg.telegram_client_id and cfg.telegram_client_secret:
        base = "https://oauth.telegram.org"
        return Provider(
            cfg.telegram_client_id,
            cfg.telegram_client_secret,
            f"{base}/auth",
            f"{base}/token",
            base,
            f"{base}/.well-known/jwks.json",
            "openid profile",
        )
    if name == "facebook" and cfg.facebook_client_id and cfg.facebook_client_secret:
        version = cfg.facebook_graph_version
        return Provider(
            cfg.facebook_client_id,
            cfg.facebook_client_secret,
            f"https://www.facebook.com/{version}/dialog/oauth",
            f"https://graph.facebook.com/{version}/oauth/access_token",
            "",
            "",
            "email public_profile",
        )
    raise Problem(
        503, "provider_unavailable", "This sign-in provider has not been configured."
    )


def redirect_uri(name: str) -> str:
    return f"{settings().public_api_origin.rstrip('/')}/api/v1/social/{name}/callback"


def authorization_url(name: str, state: str, nonce: str, challenge: str) -> str:
    provider = provider_settings(name)
    query = {
        "client_id": provider.client_id,
        "redirect_uri": redirect_uri(name),
        "scope": provider.scope,
        "state": state,
        "response_type": "code",
    }
    if name != "facebook":
        query["nonce"] = nonce
    if name in {"google", "telegram"}:
        query |= {"code_challenge_method": "S256", "code_challenge": challenge}
    return provider.authorization + "?" + urlencode(query)


def identity_from_code(
    name: str, code: str, nonce: str, verifier: str
) -> tuple[str, str | None, str | None]:
    provider = provider_settings(name)
    data = {
        "grant_type": "authorization_code",
        "code": code,
        "redirect_uri": redirect_uri(name),
        "client_id": provider.client_id,
    }
    auth = (provider.client_id, provider.secret) if name == "telegram" else None
    if not auth:
        data["client_secret"] = provider.secret
    if name in {"telegram", "google"}:
        data["code_verifier"] = verifier
    try:
        if name == "facebook":
            token_response = httpx.get(provider.token, params=data, timeout=10)
        else:
            token_response = httpx.post(
                provider.token, data=data, auth=auth, timeout=10
            )
        token_response.raise_for_status()
        body = token_response.json()
        if name == "facebook":
            response = httpx.get(
                f"https://graph.facebook.com/{settings().facebook_graph_version}/me",
                params={"fields": "id,name,email"},
                headers={"Authorization": f"Bearer {body['access_token']}"},
                timeout=10,
            )
            response.raise_for_status()
            user = response.json()
            return user["id"], user.get("email"), user.get("name")
        token = body["id_token"]
        key = jwt.PyJWKClient(provider.jwks, timeout=8).get_signing_key_from_jwt(token)
        user = jwt.decode(
            token,
            key.key,
            algorithms=["RS256"],
            audience=provider.client_id,
            issuer=provider.issuer,
            options={"require": ["sub", "exp", "iss", "aud"]},
        )
        if name != "telegram" or "nonce" in user:
            if user.get("nonce") != nonce:
                raise ValueError("Provider nonce does not match")
        return user["sub"], user.get("email"), user.get("name")
    except (httpx.HTTPError, jwt.PyJWTError, KeyError, ValueError):
        raise Problem(
            422,
            "provider_sign_in_failed",
            "The sign-in provider could not verify this request.",
        ) from None
