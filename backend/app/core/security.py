import base64
import hashlib
import hmac
import json
import secrets
import time
from typing import Any

import jwt
from fastapi import Header, HTTPException, Request, status

from app.core.config import get_settings
from app.core.local_db import get_db
from app.core.supabase import optional_data, optional_supabase_client

_JWKS_CLIENTS: dict[str, jwt.PyJWKClient] = {}


def session_version(password_hash: str) -> str:
    return hashlib.sha256(password_hash.encode()).hexdigest()


def require_webhook_secret(provided: str | None, expected: str | None) -> None:
    if (
        not expected
        or len(expected) < 32
        or expected in {"afterclass-events-webhook-secret", "afterclass-onboarding-webhook-secret"}
        or not provided
        or not secrets.compare_digest(provided.encode(), expected.encode())
    ):
        raise HTTPException(status_code=401, detail="Invalid webhook token.")


def _get_jwks_client(jwks_url: str) -> jwt.PyJWKClient:
    client = _JWKS_CLIENTS.get(jwks_url)
    if client is None:
        client = jwt.PyJWKClient(jwks_url)
        _JWKS_CLIENTS[jwks_url] = client
    return client


def sign_session(payload: dict[str, Any]) -> str | None:
    settings = get_settings()
    secret = settings.auth_session_secret
    if not secret and settings.app_env.lower() != "production":
        secret = "afterclass-local-development-secret-change-before-deploy"
    if not secret or len(secret) < 32:
        return None
    encoded = base64.urlsafe_b64encode(
        json.dumps(payload, separators=(",", ":")).encode()
    ).decode().rstrip("=")
    signature = hmac.new(secret.encode(), encoded.encode(), hashlib.sha256).digest()
    return f"{encoded}.{base64.urlsafe_b64encode(signature).decode().rstrip('=')}"


def _portal_account(column: str, value: str) -> dict | None:
    if column not in {"id", "clerk_user_id"}:
        return None
    sb = optional_supabase_client()
    if sb is not None:
        return optional_data(sb.table("portal_accounts").select("*").eq(column, value).maybe_single().execute())
    conn = get_db()
    try:
        row = conn.execute(f"SELECT * FROM portal_accounts WHERE {column} = ?", (value,)).fetchone()
        return dict(row) if row else None
    finally:
        conn.close()


def _verify_clerk_jwt(token: str) -> dict | None:
    settings = get_settings()
    if not settings.clerk_enabled or not settings.clerk_jwks_url or not settings.clerk_issuer or token.count(".") != 2:
        return None
    try:
        signing_key = _get_jwks_client(settings.clerk_jwks_url).get_signing_key_from_jwt(token)
        decode_kwargs: dict[str, Any] = {"algorithms": ["RS256"], "options": {"verify_aud": False}}
        if settings.clerk_issuer:
            decode_kwargs["issuer"] = settings.clerk_issuer
        claims = jwt.decode(token, signing_key.key, **decode_kwargs)
        subject = claims.get("sub")
        if not isinstance(subject, str) or not subject or not claims.get("exp"):
            return None
        account = _portal_account("clerk_user_id", subject)
        if not account or account.get("status") != "active" or account.get("role") not in {"superadmin", "club_lead", "dhanda_vendor"}:
            return None
        return {
            "id": account["id"],
            "clerkUserId": subject,
            "username": account["username"],
            "email": account.get("email"),
            "name": account.get("full_name"),
            "role": account["role"],
            "clubId": account.get("club_id"),
            "businessId": str(account["business_id"]) if account.get("business_id") else None,
            "campusId": account.get("campus_id") or "auk",
            "exp": int(claims.get("exp", 0)) * 1000,
        }
    except Exception:
        return None


def session_from_request(request: Request) -> dict | None:
    authorization = request.headers.get("authorization", "")
    token = authorization[7:] if authorization.startswith("Bearer ") else request.cookies.get("afterclass_session")
    if not token:
        return None

    if token.count(".") == 2:
        return _verify_clerk_jwt(token)

    settings = get_settings()
    secret = settings.auth_session_secret
    if not secret and settings.app_env.lower() != "production":
        secret = "afterclass-local-development-secret-change-before-deploy"
    if (
        not secret
        or len(secret) < 32
        or secret == "replace_with_a_long_random_secret"
        or token.count(".") != 1
    ):
        return None
    encoded, signature = token.split(".", 1)
    expected = hmac.new(secret.encode(), encoded.encode(), hashlib.sha256).digest()
    try:
        actual = base64.urlsafe_b64decode(signature + "=" * (-len(signature) % 4))
        if not hmac.compare_digest(expected, actual):
            return None
        payload = json.loads(base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4)))
    except (ValueError, TypeError, json.JSONDecodeError):
        return None
    if (
        not isinstance(payload, dict)
        or not isinstance(payload.get("role"), str)
        or not isinstance(payload.get("exp"), (int, float))
        or payload["exp"] <= time.time() * 1000
    ):
        return None
    if payload.get("id") and payload.get("username"):
        try:
            account = _portal_account("id", str(payload["id"]))
            if (
                not account
                or account.get("status") != "active"
                or account.get("role") != payload.get("role")
                or not payload.get("sessionVersion")
                or not secrets.compare_digest(payload["sessionVersion"], session_version(account.get("password_hash") or ""))
            ):
                return None
        except Exception:
            return None
    return {key: value for key, value in payload.items() if key != "sessionVersion"}


def require_admin_token(x_admin_token: str | None = Header(default=None)) -> None:
    expected = get_settings().admin_api_token
    if (
        not expected
        or len(expected) < 32
        or expected == "replace_with_a_long_random_token"
        or not x_admin_token
        or not secrets.compare_digest(x_admin_token, expected)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="A valid X-Admin-Token is required.",
        )


def require_session(request: Request) -> dict:
    user = session_from_request(request)
    if not user:
        raise HTTPException(status_code=401, detail="Please sign in.")
    return user


def require_superadmin(request: Request) -> dict:
    user = require_session(request)
    if user.get("role") != "superadmin":
        raise HTTPException(status_code=403, detail="Superadmin access is required.")
    return user


def require_diagnostics_token(x_diagnostics_token: str | None = Header(default=None)) -> None:
    settings = get_settings()
    if settings.app_env.lower() == "production" or not settings.enable_db_diagnostics:
        raise HTTPException(status_code=404, detail="Not found.")
    expected = settings.diagnostics_api_token
    if (
        not expected
        or len(expected) < 32
        or expected == "replace_with_a_different_long_random_token"
        or not x_diagnostics_token
        or not secrets.compare_digest(x_diagnostics_token, expected)
    ):
        raise HTTPException(status_code=401, detail="A valid X-Diagnostics-Token is required.")
