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

_JWKS_CLIENTS: dict[str, jwt.PyJWKClient] = {}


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


def _verify_clerk_jwt(token: str) -> dict | None:
    settings = get_settings()
    if not settings.clerk_jwks_url or token.count(".") != 2:
        return None
    try:
        signing_key = _get_jwks_client(settings.clerk_jwks_url).get_signing_key_from_jwt(token)
        decode_kwargs: dict[str, Any] = {"algorithms": ["RS256"], "options": {"verify_aud": False}}
        if settings.clerk_issuer:
            decode_kwargs["issuer"] = settings.clerk_issuer
        claims = jwt.decode(token, signing_key.key, **decode_kwargs)
        metadata = claims.get("public_metadata") or claims.get("metadata") or {}
        if not isinstance(metadata, dict):
            metadata = {}
        role = metadata.get("role") or claims.get("role")
        if not isinstance(role, str) or role not in {"superadmin", "club_lead", "dhanda_vendor"}:
            return None
        return {
            "id": claims.get("sub"),
            "clerkUserId": claims.get("sub"),
            "username": claims.get("username") or claims.get("email") or claims.get("sub"),
            "email": claims.get("email"),
            "name": claims.get("name") or claims.get("username") or "Afterclass User",
            "role": role,
            "clubId": metadata.get("clubId"),
            "clubName": metadata.get("clubName"),
            "businessId": metadata.get("businessId"),
            "businessName": metadata.get("businessName"),
            "campusId": metadata.get("campusId") or "auk",
            "exp": int(claims.get("exp", 0)) * 1000,
        }
    except Exception:
        return None


def session_from_request(request: Request) -> dict | None:
    token = request.cookies.get("afterclass_session")
    authorization = request.headers.get("authorization", "")
    if not token and authorization.startswith("Bearer "):
        token = authorization[7:]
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
    return payload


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
