import base64
import hashlib
import secrets
import uuid
from datetime import datetime

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.core.audit import record_audit
from app.core.config import get_settings
from app.core.local_db import get_db
from app.core.security import require_superadmin

router = APIRouter(prefix="/apikeys", tags=["API Keys / Secret Notes"])


class ApiKeyCreate(BaseModel):
    label: str = Field(min_length=1, max_length=120)
    key_value: str = Field(min_length=1, max_length=5000)
    category: str = Field(default="General", max_length=80)


def _encryption_key() -> bytes:
    secret = get_settings().auth_session_secret
    if not secret and get_settings().app_env.lower() != "production":
        secret = "afterclass-local-development-secret-change-before-deploy"
    if not secret or len(secret) < 32:
        raise HTTPException(status_code=503, detail="A strong AUTH_SESSION_SECRET is required for encrypted secret storage.")
    return hashlib.sha256(secret.encode()).digest()


def _encrypt(value: str) -> str:
    nonce = secrets.token_bytes(12)
    return "enc:v1:" + base64.urlsafe_b64encode(nonce + AESGCM(_encryption_key()).encrypt(nonce, value.encode(), None)).decode()


def _decrypt(value: str) -> str:
    if not value.startswith("enc:v1:"):
        return value
    try:
        raw = base64.urlsafe_b64decode(value[6:])
        return AESGCM(_encryption_key()).decrypt(raw[:12], raw[12:], None).decode()
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Stored secret could not be decrypted.") from exc


@router.get("", dependencies=[Depends(require_superadmin)])
def list_api_keys() -> dict:
    conn = get_db()
    try:
        rows = conn.execute("SELECT id, label, key_value, category, created_at FROM api_keys ORDER BY created_at DESC").fetchall()
        keys = []
        with conn:
            for row in rows:
                value = row["key_value"]
                if not value.startswith("enc:v1:"):
                    value = _encrypt(value)
                    conn.execute("UPDATE api_keys SET key_value = ? WHERE id = ?", (value, row["id"]))
                try:
                    plaintext = _decrypt(value)
                except HTTPException:
                    plaintext = None
                keys.append({
                    "id": row["id"], "label": row["label"], "category": row["category"],
                    "created_at": row["created_at"] or "", "decryptable": plaintext is not None,
                    "hint": f"••••{plaintext[-4:]}" if plaintext and len(plaintext) > 4 else "••••",
                })
        return {"success": True, "encrypted": True, "data": keys}
    finally:
        conn.close()


@router.post("", dependencies=[Depends(require_superadmin)])
def create_api_key(payload: ApiKeyCreate):
    key_id = f"key_{uuid.uuid4().hex[:8]}"
    created_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    label, category, encrypted = payload.label.strip(), payload.category.strip() or "General", _encrypt(payload.key_value.strip())
    conn = get_db()
    try:
        with conn:
            conn.execute(
                "INSERT INTO api_keys (id, label, key_value, category, created_at) VALUES (?, ?, ?, ?, ?)",
                (key_id, label, encrypted, category, created_at),
            )
        record_audit(actor="superadmin", action=f"Stored encrypted secret: {label}", category="Security", resource_id=key_id)
        return {"success": True, "data": {"id": key_id, "label": label, "category": category, "created_at": created_at, "hint": f"••••{payload.key_value.strip()[-4:]}"}}
    finally:
        conn.close()


@router.get("/{key_id}/reveal", dependencies=[Depends(require_superadmin)])
def reveal_api_key(key_id: str) -> dict:
    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM api_keys WHERE id = ?", (key_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Key note not found.")
        value = row["key_value"]
        if not value.startswith("enc:v1:"):
            value = _encrypt(value)
            with conn:
                conn.execute("UPDATE api_keys SET key_value = ? WHERE id = ?", (value, key_id))
        record_audit(actor="superadmin", action=f"Revealed secret: {row['label']}", category="Security", resource_id=key_id)
        return {"success": True, "data": {"id": key_id, "key_value": _decrypt(value)}}
    finally:
        conn.close()


@router.delete("/{key_id}", dependencies=[Depends(require_superadmin)])
def delete_api_key(key_id: str):
    conn = get_db()
    try:
        with conn:
            cursor = conn.execute("DELETE FROM api_keys WHERE id = ?", (key_id,))
            if cursor.rowcount == 0:
                raise HTTPException(status_code=404, detail="Key note not found.")
        record_audit(actor="superadmin", action=f"Deleted secret: {key_id}", category="Security", resource_id=key_id)
        return {"success": True, "message": "Key note deleted."}
    finally:
        conn.close()
