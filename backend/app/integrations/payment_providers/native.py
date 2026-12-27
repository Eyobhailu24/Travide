from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path
from urllib.parse import quote

import google.auth
import httpx
from appstoreserverlibrary.api_client import APIException, AppStoreServerAPIClient
from appstoreserverlibrary.models.Environment import Environment
from appstoreserverlibrary.signed_data_verifier import SignedDataVerifier, VerificationException
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request

from app.core.config import settings
from app.core.problems import Problem


def google_payload(token: str) -> dict:
    try:
        credentials, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/androidpublisher"])
        credentials.refresh(Request())
        application = quote(settings().play_package_name, safe="")
        url = f"https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{application}/purchases/subscriptionsv2/tokens/{quote(token, safe='')}"
        response = httpx.get(url, headers={"Authorization": f"Bearer {credentials.token}"}, timeout=12)
        response.raise_for_status()
        return response.json()
    except (httpx.HTTPError, GoogleAuthError, ValueError):
        raise Problem(503, "purchase_verification_unavailable", "Google Play purchase verification is unavailable.") from None


def google_entitlement(payload: dict, product: str):
    expiries = [datetime.fromisoformat(item["expiryTime"].replace("Z", "+00:00")) for item in payload.get("lineItems", [])
                if item.get("productId") == product and item.get("expiryTime")]
    if not expiries:
        raise Problem(422, "unexpected_product", "This purchase doesn't match the selected plan.")
    account = payload.get("externalAccountIdentifiers", {}).get("obfuscatedExternalAccountId")
    state = payload.get("subscriptionState")
    end = max(expiries)
    active = state in {"SUBSCRIPTION_STATE_ACTIVE", "SUBSCRIPTION_STATE_IN_GRACE_PERIOD", "SUBSCRIPTION_STATE_CANCELED"}
    return account, end, active


@lru_cache
def apple_components():
    cfg = settings()
    if not (cfg.apple_store_issuer_id and cfg.apple_store_key_id and cfg.apple_store_key_file and cfg.apple_root_certificates):
        raise Problem(503, "purchase_verification_unavailable", "App Store purchase verification has not been configured.")
    environment = Environment.PRODUCTION if cfg.apple_store_environment == "production" else Environment.SANDBOX
    roots = [Path(certificate.strip()).read_bytes() for certificate in cfg.apple_root_certificates.split(",") if certificate.strip()]
    api = AppStoreServerAPIClient(cfg.apple_store_key_file.read_bytes(), cfg.apple_store_key_id,
                                  cfg.apple_store_issuer_id, cfg.apple_bundle_id, environment)
    verifier = SignedDataVerifier(roots, True, environment, cfg.apple_bundle_id, cfg.apple_app_id)
    return api, verifier


def apple_entitlement(transaction_id: str, product: str):
    try:
        api, verifier = apple_components()
        initial = verifier.verify_and_decode_signed_transaction(api.get_transaction_info(transaction_id).signedTransactionInfo)
        if initial.productId != product:
            raise Problem(422, "unexpected_product", "This purchase doesn't match the selected plan.")
        status = api.get_all_subscription_statuses(initial.originalTransactionId)
        entries = [entry for group in (status.data or []) for entry in (group.lastTransactions or [])
                   if entry.originalTransactionId == initial.originalTransactionId]
        if not entries:
            return initial.appAccountToken, initial.originalTransactionId, None, False
        entry = entries[0]
        latest = verifier.verify_and_decode_signed_transaction(entry.signedTransactionInfo)
        if latest.productId != product:
            return initial.appAccountToken, initial.originalTransactionId, None, False
        expires = latest.expiresDate or 0
        if entry.status == 4 and entry.signedRenewalInfo:
            renewal = verifier.verify_and_decode_renewal_info(entry.signedRenewalInfo)
            expires = max(expires, renewal.gracePeriodExpiresDate or 0)
        end = datetime.fromtimestamp(expires / 1000, UTC) if expires else None
        return latest.appAccountToken or initial.appAccountToken, initial.originalTransactionId, end, entry.status in {1, 4} and not latest.revocationDate
    except (APIException, VerificationException, OSError, ValueError, TypeError, AttributeError):
        raise Problem(503, "purchase_verification_unavailable", "App Store purchase verification is unavailable.") from None
