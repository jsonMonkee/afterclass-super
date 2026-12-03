import re
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, field_validator

from app.core.audit import record_audit
from app.core.config import get_settings
from app.core.security import require_superadmin
from app.core.supabase import get_supabase_auth_client, get_supabase_client

router = APIRouter(prefix="/settings", tags=["System Settings"])
ENV_PATH = Path(__file__).resolve().parents[3] / ".env"
ENV_FIELDS = {
    "razorpay_key_id": "RAZORPAY_KEY_ID",
    "razorpay_key_secret": "RAZORPAY_KEY_SECRET",
    "razorpay_webhook_secret": "RAZORPAY_WEBHOOK_SECRET",
    "cloudinary_cloud_name": "CLOUDINARY_CLOUD_NAME",
    "cloudinary_api_key": "CLOUDINARY_API_KEY",
    "cloudinary_api_secret": "CLOUDINARY_API_SECRET",
    "supabase_url": "SUPABASE_URL",
    "supabase_publishable_key": "SUPABASE_PUBLISHABLE_KEY",
    "groq_api_key": "GROQ_API_KEY",
}
SECRET_FIELDS = {
    "razorpay_key_secret", "razorpay_webhook_secret", "cloudinary_api_secret",
    "supabase_publishable_key", "groq_api_key",
}


class SettingsPayload(BaseModel):
    razorpay_key_id: str | None = ""
    razorpay_key_secret: str | None = ""
    razorpay_webhook_secret: str | None = ""
    cloudinary_cloud_name: str | None = ""
    cloudinary_api_key: str | None = ""
    cloudinary_api_secret: str | None = ""
    supabase_url: str | None = ""
    supabase_publishable_key: str | None = ""
    groq_api_key: str | None = ""

    @field_validator("supabase_url")
    @classmethod
    def validate_supabase_url(cls, value):
        if value and not value.startswith("https://"):
            raise ValueError("Supabase URL must use HTTPS.")
        return value


def _read_values() -> dict[str, str]:
    content = ENV_PATH.read_text(encoding="utf-8") if ENV_PATH.exists() else ""
    return {field: _env_value(content, env_key) for field, env_key in ENV_FIELDS.items()}


def _env_value(content: str, key: str) -> str:
    match = re.search(rf'^{key}=(.*)$', content, re.MULTILINE)
    return match.group(1).strip().strip('"').strip("'") if match else ""


@router.get("", dependencies=[Depends(require_superadmin)])
def read_system_settings():
    values = _read_values()
    data = {}
    for field in ENV_FIELDS:
        data[field] = "" if field in SECRET_FIELDS else values[field]
        data[f"{field}_configured"] = bool(values[field])
    return {"success": True, "data": data}


@router.post("", dependencies=[Depends(require_superadmin)])
def update_system_settings(payload: SettingsPayload):
    values = _read_values()
    updates = {ENV_FIELDS[field]: value for field, value in payload.model_dump().items() if field in ENV_FIELDS}
    for field in SECRET_FIELDS:
        env_key = ENV_FIELDS[field]
        if not updates[env_key]:
            updates[env_key] = values[field]
    content = ENV_PATH.read_text(encoding="utf-8") if ENV_PATH.exists() else ""
    lines, seen = [], set()
    def quote_env(value: str) -> str:
        return value.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n").replace("\r", "")

    for line in content.splitlines():
        key = line.split("=", 1)[0].strip() if "=" in line and not line.strip().startswith("#") else None
        if key in updates:
            lines.append(f'{key}="{quote_env(updates[key])}"')
            seen.add(key)
        else:
            lines.append(line)
    lines.extend(f'{key}="{quote_env(value)}"' for key, value in updates.items() if key not in seen)
    temporary = ENV_PATH.with_suffix(".env.tmp")
    temporary.write_text("\n".join(lines) + "\n", encoding="utf-8")
    temporary.replace(ENV_PATH)
    active_settings = get_settings()
    for field in ENV_FIELDS:
        env_key = ENV_FIELDS[field]
        if hasattr(active_settings, field):
            setattr(active_settings, field, updates[env_key] or None)
    get_supabase_client.cache_clear()
    get_supabase_auth_client.cache_clear()
    record_audit(actor="superadmin", action="Updated system settings", category="Settings")
    return {"success": True, "message": "Settings saved to backend .env."}
