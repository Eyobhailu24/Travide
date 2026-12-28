"""Offline sign-in regression checks; no env files or external services.

Run with the existing virtualenv: python -I -B tests/test_social_providers.py
"""

import sys
import unittest
from datetime import UTC, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def offline_only(event, args):
    if event == "open" and isinstance(args[0], (str, bytes)):
        name = args[0].decode() if isinstance(args[0], bytes) else args[0]
        if Path(name).name.startswith(".env"):
            raise AssertionError("Env-file access is forbidden in offline checks.")
    if event in {"socket.connect", "socket.getaddrinfo"}:
        address = args[1] if event == "socket.connect" else args
        if not isinstance(address, tuple) or address[0] not in {"127.0.0.1", "::1"}:
            raise AssertionError("External networking is forbidden in offline checks.")
    if event == "sqlite3.connect":
        raise AssertionError("Database connections are forbidden in offline checks.")


sys.addaudithook(offline_only)

from app.core import config
from pydantic import TypeAdapter, ValidationError

# model_construct skips all Settings environment/dotenv sources. Patch before
# importing account handlers so even their database module sees only this fake.
fake_config = config.Settings.model_construct(database_url="sqlite://")
settings_patch = patch.object(config, "settings", return_value=fake_config)
settings_patch.start()

from app.core.problems import Problem
from app.integrations.identity_providers import social as providers
from app.modules.accounts.routes import session_management, social
from app.modules.accounts.schemas import AccountView


def tearDownModule():
    settings_patch.stop()


class ProviderTests(unittest.TestCase):
    def test_supported_provider_contract_excludes_apple(self):
        validator = TypeAdapter(providers.SocialProvider)
        for provider in ("google", "facebook", "telegram"):
            self.assertEqual(validator.validate_python(provider), provider)
        for provider in ("apple", "unknown"):
            with self.subTest(provider=provider), self.assertRaises(ValidationError):
                validator.validate_python(provider)

    def test_apple_is_rejected_before_loading_configuration(self):
        with patch.object(providers, "settings") as settings:
            with self.assertRaises(Problem) as caught:
                providers.provider_settings("apple")
            self.assertEqual(caught.exception.code, "provider_unavailable")
            settings.assert_not_called()

    def test_apple_login_settings_removed_billing_settings_retained(self):
        fields = config.Settings.model_fields
        for field in (
            "apple_client_id",
            "apple_team_id",
            "apple_login_key_id",
            "apple_login_key_file",
        ):
            self.assertNotIn(field, fields)
        for field in (
            "apple_store_key_id",
            "apple_store_issuer_id",
            "apple_store_key_file",
            "apple_bundle_id",
            "apple_app_id",
            "apple_root_certificates",
        ):
            self.assertIn(field, fields)

    def test_remaining_authorization_urls_keep_their_protocol_settings(self):
        cfg = config.Settings.model_construct(
            public_api_origin="https://offline.invalid",
            google_client_id="offline-google-client",
            google_client_secret="offline-google-value",
            facebook_client_id="offline-facebook-client",
            facebook_client_secret="offline-facebook-value",
            telegram_client_id="offline-telegram-client",
            telegram_client_secret="offline-telegram-value",
        )
        hosts = {
            "google": "accounts.google.com",
            "facebook": "www.facebook.com",
            "telegram": "oauth.telegram.org",
        }
        with patch.object(providers, "settings", return_value=cfg):
            for provider, host in hosts.items():
                with self.subTest(provider=provider):
                    url = urlparse(
                        providers.authorization_url(
                            provider,
                            "offline-state",
                            "offline-nonce",
                            "offline-challenge",
                        )
                    )
                    query = parse_qs(url.query)
                    self.assertEqual(url.hostname, host)
                    self.assertEqual(
                        query["redirect_uri"],
                        [f"https://offline.invalid/api/v1/social/{provider}/callback"],
                    )
                    self.assertEqual(query["state"], ["offline-state"])
                    self.assertNotIn("client_secret", query)
                    if provider in {"google", "telegram"}:
                        self.assertEqual(query["code_challenge_method"], ["S256"])
                        self.assertEqual(query["nonce"], ["offline-nonce"])
                    else:
                        self.assertNotIn("code_challenge", query)


class ExchangeTests(unittest.TestCase):
    def proof_and_attempt(self, provider):
        proof = social.SocialProof(handoff="h" * 32, verifier="v" * 43)
        attempt = SimpleNamespace(
            provider=provider,
            subject="offline-subject",
            account_id=None,
            challenge=social.challenge_for(proof.verifier),
            expires_at=datetime.now(UTC) + timedelta(minutes=5),
        )
        return proof, attempt

    def test_existing_apple_handoff_cannot_issue_a_session(self):
        proof, attempt = self.proof_and_attempt("apple")
        db = Mock()
        db.scalar.return_value = attempt
        with patch.object(social, "issue_session") as issue:
            with self.assertRaises(Problem) as caught:
                social.exchange(proof, db)
            self.assertEqual(caught.exception.code, "invalid_social_exchange")
            issue.assert_not_called()
            db.get.assert_not_called()
            db.commit.assert_not_called()

    def test_supported_handoffs_can_still_sign_in(self):
        for provider in providers.SUPPORTED_PROVIDERS:
            with self.subTest(provider=provider):
                proof, attempt = self.proof_and_attempt(provider)
                db = Mock()
                db.scalar.return_value = attempt
                db.get.side_effect = [
                    SimpleNamespace(account_id="offline-account"),
                    SimpleNamespace(id="offline-account", active=True),
                ]
                view = AccountView(
                    id="offline-account",
                    email="offline@example.invalid",
                    display_name="Offline",
                    permissions=["routes.read"],
                )
                with (
                    patch.object(
                        social, "issue_session", return_value="offline-session"
                    ) as issue,
                    patch.object(
                        social, "effective_permissions", return_value={"routes.read"}
                    ),
                    patch.object(social, "account_view", return_value=view),
                ):
                    result = social.exchange(proof, db)
                self.assertEqual(result.account.id, "offline-account")
                issue.assert_called_once_with(db, "offline-account")
                db.delete.assert_called_once_with(attempt)

    def test_identity_list_filters_to_enabled_providers(self):
        db = Mock()
        db.scalars.return_value = iter(["google", "telegram"])
        result = session_management.identities(
            db, SimpleNamespace(account=SimpleNamespace(id="offline-account"))
        )
        self.assertEqual(result, {"items": ["google", "telegram"]})
        params = db.scalars.call_args.args[0].compile().params
        self.assertIn("offline-account", params.values())
        allowed = next(value for value in params.values() if isinstance(value, list))
        self.assertEqual(set(allowed), {"google", "facebook", "telegram"})


if __name__ == "__main__":
    unittest.main(verbosity=2)
