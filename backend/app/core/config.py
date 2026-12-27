from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: Literal["development", "production"] = "development"
    database_url: str = "sqlite:///./.data/travide.db"
    media_directory: Path = Path(".data/media")
    session_hours: int = 24
    notification_worker_enabled: bool = True
    push_delivery_enabled: bool = False
    notification_email_enabled: bool = False
    expo_push_access_token: str | None = None
    r2_account_id: str | None = None
    r2_bucket: str | None = None
    r2_access_key_id: str | None = None
    r2_secret_access_key: str | None = None
    google_routes_api_key: str | None = None
    google_places_api_key: str | None = None
    public_api_origin: str = "http://localhost:8000"
    website_origin: str = "http://localhost:3000"
    verification_secret: str | None = None
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_from: str | None = None
    twilio_account_sid: str | None = None
    twilio_auth_token: str | None = None
    twilio_verify_service_sid: str | None = None
    google_client_id: str | None = None
    google_client_secret: str | None = None
    facebook_client_id: str | None = None
    facebook_client_secret: str | None = None
    facebook_graph_version: str = "v25.0"
    telegram_client_id: str | None = None
    telegram_client_secret: str | None = None
    apple_client_id: str | None = None
    apple_team_id: str | None = None
    apple_login_key_id: str | None = None
    apple_login_key_file: Path | None = None
    chapa_secret_key: str | None = None
    play_package_name: str = "com.travide.app"
    play_notification_audience: str | None = None
    play_notification_email: str | None = None
    apple_bundle_id: str = "com.travide.app"
    apple_app_id: int | None = None
    apple_store_environment: Literal["sandbox", "production"] = "sandbox"
    apple_store_key_id: str | None = None
    apple_store_issuer_id: str | None = None
    apple_store_key_file: Path | None = None
    apple_root_certificates: str | None = None

    @property
    def sqlalchemy_url(self) -> str:
        if self.database_url.startswith("postgresql://"):
            return self.database_url.replace(
                "postgresql://", "postgresql+psycopg://", 1
            )
        return self.database_url

    def validate_runtime(self) -> None:
        if self.notification_email_enabled and not (self.smtp_host and self.smtp_from):
            raise ValueError("Notification emails require SMTP_HOST and SMTP_FROM.")
        r2 = (
            self.r2_account_id,
            self.r2_bucket,
            self.r2_access_key_id,
            self.r2_secret_access_key,
        )
        if any(r2) and not all(r2):
            raise ValueError("Configure all four R2 settings together.")
        if self.app_env == "production" and (
            self.sqlalchemy_url.startswith("sqlite") or not all(r2)
        ):
            raise ValueError("Production requires PostgreSQL and private R2 storage.")
        if self.app_env == "production" and (
            not self.verification_secret
            or len(self.verification_secret) < 32
            or not self.public_api_origin.startswith("https://")
            or not self.website_origin.startswith("https://")
        ):
            raise ValueError(
                "Production requires a verification secret of at least 32 characters and HTTPS origins."
            )


@lru_cache
def settings() -> Settings:
    return Settings()
