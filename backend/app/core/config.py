from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Afterclass API"
    app_env: str = "production"
    api_prefix: str = "/api/v1"
    frontend_origin: str = "http://localhost:3000"
    cors_allowed_origins: str = ""
    supabase_url: str | None = None
    supabase_secret_key: str | None = None
    supabase_service_role_key: str | None = None
    supabase_publishable_key: str | None = None
    supabase_anon_key: str | None = None
    auth_session_secret: str | None = None
    admin_api_token: str | None = None
    enable_db_diagnostics: bool = False
    diagnostics_api_token: str | None = None
    afterclass_enable_demo_accounts: bool = False
    events_webhook_secret: str | None = None
    onboarding_webhook_secret: str | None = None
    razorpay_key_id: str | None = None
    razorpay_key_secret: str | None = None
    razorpay_webhook_secret: str | None = None
    razorpay_public_key_id: str | None = None
    supabase_storage_bucket: str = "afterclass-images"
    cloudinary_cloud_name: str | None = None
    cloudinary_upload_preset: str = "afterclass_uploads"
    cloudinary_api_key: str | None = None
    cloudinary_api_secret: str | None = None
    groq_api_key: str | None = None
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_user: str | None = None
    smtp_password: str | None = None
    smtp_from_email: str | None = None
    smtp_from_name: str = "Afterclass Amity"
    socials_demo_mode: bool | None = None
    meta_graph_version: str = "v21.0"
    meta_access_token: str | None = None
    x_access_token: str | None = None
    threads_access_token: str | None = None
    threads_user_id: str | None = None
    linkedin_access_token: str | None = None
    linkedin_author_urn: str | None = None
    reddit_client_id: str | None = None
    reddit_client_secret: str | None = None
    reddit_username: str | None = None
    reddit_password: str | None = None
    reddit_user_agent: str = "afterclass-superadmin/1.0"
    instagram_access_token: str | None = None
    instagram_user_id: str | None = None
    clerk_enabled: bool = False
    clerk_secret_key: str | None = None
    clerk_publishable_key: str | None = None
    clerk_jwks_url: str | None = None
    clerk_issuer: str | None = None

    @property
    def social_demo_enabled(self) -> bool:
        if self.socials_demo_mode is not None:
            return self.socials_demo_mode
        return self.app_env.lower() != "production"

    @property
    def allowed_origins(self) -> list[str]:
        raw = [self.frontend_origin, *self.cors_allowed_origins.split(",")]
        seen: list[str] = []
        for item in raw:
            cleaned = item.strip().rstrip("/")
            if cleaned and cleaned not in seen:
                seen.append(cleaned)
        return seen

    @property
    def clerk_configured(self) -> bool:
        return bool(self.clerk_enabled and self.clerk_secret_key and self.clerk_jwks_url and self.clerk_issuer)

    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[2] / ".env",
        env_file_encoding="utf-8",
        env_prefix="",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
