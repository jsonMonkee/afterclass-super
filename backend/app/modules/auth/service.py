import hashlib
import hmac
import secrets
import time
from datetime import datetime, timezone

from app.core.config import get_settings
from app.core.local_db import get_db
from app.core.security import session_version, sign_session
from app.core.supabase import optional_data, optional_supabase_client

DEMO_ACCOUNTS = {
    "club_turing": {
        "password": "password123", "role": "club_lead", "name": "Turing Club Lead",
        "clubId": "turing-club", "clubName": "Amity Turing Club", "email": "lead.turing@amity.edu",
    },
    "club_cadence": {
        "password": "password123", "role": "club_lead", "name": "Cadence Music Lead",
        "clubId": "cadence", "clubName": "Cadence — The Music Society", "email": "lead.cadence@amity.edu",
    },
    "vendor_ananya": {
        "password": "password123", "role": "dhanda_vendor", "name": "Ananya S. (Crumb Theory)",
        "businessName": "The Crumb Theory Bakery", "email": "ananya.crumb@amity.edu",
    },
    "superadmin": {
        "password": "wyrcan_superadmin_2026", "role": "superadmin",
        "name": "Wyrcan Platform Engineer", "email": "dev@wyrcan.io",
    },
}


class AccountPausedError(RuntimeError):
    """Raised when a provisioned portal account is paused by a Super Admin."""


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.scrypt(password.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1)
    return f"scrypt${salt}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    if not stored_hash or not stored_hash.startswith("scrypt$"):
        return False
    parts = stored_hash.split("$", 2)
    if len(parts) != 3:
        return False
    _, salt, expected_hex = parts
    digest = hashlib.scrypt(password.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1)
    return hmac.compare_digest(digest.hex(), expected_hex)


def generate_temp_password(length: int = 12) -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
    return "".join(secrets.choice(alphabet) for _ in range(length))


def _find_provisioned_account(identifier: str) -> dict | None:
    ident = identifier.strip().lower()
    if not ident:
        return None
    sb = optional_supabase_client()
    if sb is not None:
        by_user = optional_data(sb.table("portal_accounts").select("*").eq("username", ident).maybe_single().execute())
        if by_user:
            return by_user
        return optional_data(sb.table("portal_accounts").select("*").eq("email", ident).maybe_single().execute())

    conn = get_db()
    try:
        row = conn.execute(
            "SELECT * FROM portal_accounts WHERE lower(username) = ? OR lower(email) = ? LIMIT 1",
            (ident, ident),
        ).fetchone()
        return dict(row) if row else None
    finally:
        conn.close()


def _touch_last_login(account_id: str) -> None:
    now_iso = datetime.now(timezone.utc).isoformat()
    sb = optional_supabase_client()
    if sb is not None:
        try:
            sb.table("portal_accounts").update({"last_login_at": now_iso}).eq("id", account_id).execute()
        except Exception:
            pass
        return
    conn = get_db()
    try:
        with conn:
            conn.execute("UPDATE portal_accounts SET last_login_at = ? WHERE id = ?", (now_iso, account_id))
    finally:
        conn.close()


def authenticate(username: str, password: str) -> tuple[dict, str] | None:
    ident = username.strip().lower()
    account = _find_provisioned_account(ident)
    if account is not None:
        if not verify_password(password, account.get("password_hash", "")):
            return None
        if account.get("status") == "paused":
            raise AccountPausedError("Your portal access has been paused by a Super Admin.")
        _touch_last_login(account["id"])
        user = {
            "id": account["id"],
            "username": account["username"],
            "email": account["email"],
            "name": account["full_name"],
            "role": account["role"],
            "clubId": account.get("club_id"),
            "clubName": account.get("department") if False else None,
            "businessId": str(account["business_id"]) if account.get("business_id") else None,
            "businessName": None,
            "campusId": account.get("campus_id") or "auk",
            "sessionVersion": session_version(account.get("password_hash") or ""),
            "exp": int(time.time() * 1000) + 24 * 60 * 60 * 1000,
        }
        token = sign_session(user)
        return (user, token) if token else None

    settings = get_settings()
    if settings.app_env.lower() == "production" or not settings.afterclass_enable_demo_accounts:
        return None
    demo = DEMO_ACCOUNTS.get(ident)
    if not demo or demo["password"] != password:
        return None
    user = {key: value for key, value in demo.items() if key != "password"}
    user.setdefault("clubId", None)
    user.setdefault("clubName", None)
    user.setdefault("businessId", None)
    user.setdefault("businessName", None)
    user.setdefault("campusId", "auk")
    user["username"] = ident
    user["exp"] = int(time.time() * 1000) + 24 * 60 * 60 * 1000
    token = sign_session(user)
    return (user, token) if token else None
