from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from uuid import NAMESPACE_DNS, uuid4, uuid5

import httpx
from fastapi import HTTPException, status

from app.core.config import get_settings
from app.core.local_db import get_db
from app.core.supabase import optional_data, optional_supabase_client
from app.modules.admin_accounts.schemas import OnboardingWebhookPayload, ProvisionAccountRequest
from app.modules.auth.service import generate_temp_password, hash_password

logger = logging.getLogger("afterclass.admin_accounts")


def _to_account_dto(row) -> dict:
    data = dict(row) if not isinstance(row, dict) else row
    return {
        "id": data["id"],
        "campusId": data.get("campus_id") or "auk",
        "username": data["username"],
        "email": data["email"],
        "role": data["role"],
        "fullName": data["full_name"],
        "phone": data.get("phone") or "",
        "instagram": data.get("instagram") or "",
        "department": data.get("department") or "",
        "batch": data.get("batch") or "",
        "clubId": data.get("club_id"),
        "businessId": str(data["business_id"]) if data.get("business_id") else None,
        "status": data.get("status") or "active",
        "clerkUserId": data.get("clerk_user_id"),
        "lastLoginAt": data.get("last_login_at"),
        "createdBy": data.get("created_by"),
        "createdAt": data.get("created_at"),
    }


def _to_application_dto(row) -> dict:
    data = dict(row) if not isinstance(row, dict) else row
    raw = data.get("raw_payload")
    if isinstance(raw, str):
        try:
            raw = json.loads(raw)
        except Exception:
            raw = {}
    return {
        "id": data["id"],
        "campusId": data.get("campus_id") or "auk",
        "applicantType": data["applicant_type"],
        "name": data["name"],
        "email": data["email"],
        "phone": data.get("phone") or "",
        "instagram": data.get("instagram") or "",
        "department": data.get("department") or "",
        "batch": data.get("batch") or "",
        "clubOrBusinessName": data["club_or_business_name"],
        "category": data.get("category") or "",
        "website": data.get("website") or "",
        "promotionInterest": data.get("promotion_interest") or "",
        "notes": data.get("notes") or "",
        "rawPayload": raw or {},
        "status": data.get("status") or "pending",
        "reviewedBy": data.get("reviewed_by"),
        "reviewedAt": data.get("reviewed_at"),
        "createdAt": data.get("created_at"),
    }


def ingest_application(payload: OnboardingWebhookPayload) -> dict:
    app_id = f"app-{uuid4().hex[:10]}"
    record = {
        "id": app_id,
        "campus_id": "auk",
        "applicant_type": payload.applicantType,
        "name": payload.name.strip(),
        "email": payload.email.strip().lower(),
        "phone": payload.phone.strip(),
        "instagram": payload.instagram.strip(),
        "department": payload.department.strip(),
        "batch": payload.batch.strip(),
        "club_or_business_name": payload.clubOrBusinessName.strip(),
        "category": payload.category.strip(),
        "website": payload.website.strip(),
        "promotion_interest": payload.promotionInterest.strip(),
        "notes": payload.notes.strip(),
        "raw_payload": payload.rawPayload or {},
        "status": "pending",
    }
    sb = optional_supabase_client()
    if sb is not None:
        inserted = sb.table("onboarding_applications").insert(record).select("*").single().execute().data
        return _to_application_dto(inserted)

    conn = get_db()
    try:
        with conn:
            conn.execute(
                """
                INSERT INTO onboarding_applications (
                    id, campus_id, applicant_type, name, email, phone, instagram,
                    department, batch, club_or_business_name, category, website,
                    promotion_interest, notes, raw_payload, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    record["id"], record["campus_id"], record["applicant_type"], record["name"],
                    record["email"], record["phone"], record["instagram"], record["department"],
                    record["batch"], record["club_or_business_name"], record["category"],
                    record["website"], record["promotion_interest"], record["notes"],
                    json.dumps(record["raw_payload"]), record["status"],
                ),
            )
            row = conn.execute("SELECT * FROM onboarding_applications WHERE id = ?", (app_id,)).fetchone()
        return _to_application_dto(row)
    finally:
        conn.close()


def list_applications(status_filter: str | None = None) -> list[dict]:
    sb = optional_supabase_client()
    if sb is not None:
        query = sb.table("onboarding_applications").select("*").eq("campus_id", "auk")
        if status_filter:
            query = query.eq("status", status_filter)
        rows = query.order("created_at", desc=True).execute().data or []
        return [_to_application_dto(r) for r in rows]

    conn = get_db()
    try:
        if status_filter:
            rows = conn.execute(
                "SELECT * FROM onboarding_applications WHERE status = ? ORDER BY created_at DESC",
                (status_filter,),
            ).fetchall()
        else:
            rows = conn.execute("SELECT * FROM onboarding_applications ORDER BY created_at DESC").fetchall()
        return [_to_application_dto(r) for r in rows]
    finally:
        conn.close()


def mark_application_status(application_id: str, new_status: str, actor: str) -> dict | None:
    now_iso = datetime.now(timezone.utc).isoformat()
    sb = optional_supabase_client()
    if sb is not None:
        res = optional_data((
            sb.table("onboarding_applications")
            .update({"status": new_status, "reviewed_by": actor, "reviewed_at": now_iso})
            .eq("id", application_id)
            .select("*")
            .maybe_single()
            .execute()
        ))
        return _to_application_dto(res) if res else None

    conn = get_db()
    try:
        with conn:
            cur = conn.execute(
                "UPDATE onboarding_applications SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?",
                (new_status, actor, now_iso, application_id),
            )
            if cur.rowcount == 0:
                return None
            row = conn.execute("SELECT * FROM onboarding_applications WHERE id = ?", (application_id,)).fetchone()
        return _to_application_dto(row) if row else None
    finally:
        conn.close()


def list_accounts(role: str | None = None) -> list[dict]:
    sb = optional_supabase_client()
    if sb is not None:
        query = sb.table("portal_accounts").select("*").eq("campus_id", "auk")
        if role:
            query = query.eq("role", role)
        rows = query.order("created_at", desc=True).execute().data or []
        return [_to_account_dto(r) for r in rows]

    conn = get_db()
    try:
        if role:
            rows = conn.execute(
                "SELECT * FROM portal_accounts WHERE role = ? ORDER BY created_at DESC",
                (role,),
            ).fetchall()
        else:
            rows = conn.execute("SELECT * FROM portal_accounts ORDER BY created_at DESC").fetchall()
        return [_to_account_dto(r) for r in rows]
    finally:
        conn.close()


def _create_clerk_user(payload: ProvisionAccountRequest, password: str, account_id: str, business_id: str | None) -> str | None:
    settings = get_settings()
    if not settings.clerk_enabled or not settings.clerk_secret_key:
        raise HTTPException(status_code=503, detail="Clerk provisioning is not configured.")
    name_parts = payload.fullName.strip().split(" ", 1)
    body = {
        "username": payload.username.strip().lower(),
        "email_address": [payload.email.strip().lower()],
        "password": password,
        "first_name": name_parts[0],
        "last_name": name_parts[1] if len(name_parts) > 1 else "",
        "public_metadata": {
            "role": payload.role,
            "clubId": payload.clubId,
            "businessId": business_id,
            "campusId": "auk",
            "portalAccountId": account_id,
        },
        "skip_password_checks": True,
    }
    try:
        resp = httpx.post(
            "https://api.clerk.com/v1/users",
            headers={"Authorization": f"Bearer {settings.clerk_secret_key}", "Content-Type": "application/json"},
            json=body,
            timeout=15,
        )
        resp.raise_for_status()
        user_id = resp.json().get("id")
        if user_id:
            return user_id
    except Exception as exc:
        logger.warning("Clerk user provisioning failed: %s", type(exc).__name__)
    raise HTTPException(status_code=502, detail="Clerk user creation failed. Check the account details and Clerk configuration.")


def _remove_clerk_user(user_id: str) -> None:
    try:
        response = httpx.delete(
            f"https://api.clerk.com/v1/users/{user_id}",
            headers={"Authorization": f"Bearer {get_settings().clerk_secret_key}"}, timeout=15,
        )
        response.raise_for_status()
    except Exception as exc:
        logger.error("Could not remove incomplete Clerk account %s: %s", user_id, type(exc).__name__)


def _sync_clerk_ban(clerk_user_id: str | None, new_status: str) -> None:
    settings = get_settings()
    if not settings.clerk_enabled or not clerk_user_id or not settings.clerk_secret_key:
        return
    action = "ban" if new_status == "paused" else "unban"
    try:
        httpx.post(
            f"https://api.clerk.com/v1/users/{clerk_user_id}/{action}",
            headers={"Authorization": f"Bearer {settings.clerk_secret_key}"},
            timeout=10,
        )
    except Exception as exc:
        logger.warning("Clerk %s failed for %s: %s", action, clerk_user_id, exc)


def provision_account(payload: ProvisionAccountRequest, actor: str) -> dict:
    username = payload.username.strip().lower()
    email = payload.email.strip().lower()
    account_id = str(uuid5(NAMESPACE_DNS, f"afterclass:account:{username}"))
    raw_password = payload.password or generate_temp_password()
    pw_hash = hash_password(raw_password)
    now_iso = datetime.now(timezone.utc).isoformat()

    sb = optional_supabase_client()
    # Check duplicates
    if sb is not None:
        dup_user = optional_data(sb.table("portal_accounts").select("id").eq("username", username).maybe_single().execute())
        dup_email = optional_data(sb.table("portal_accounts").select("id").eq("email", email).maybe_single().execute())
        if dup_user or dup_email:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this username or email already exists.")
    else:
        conn = get_db()
        try:
            dup = conn.execute(
                "SELECT id FROM portal_accounts WHERE lower(username) = ? OR lower(email) = ?",
                (username, email),
            ).fetchone()
            if dup:
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this username or email already exists.")
        finally:
            conn.close()

    clerk_user_id = _create_clerk_user(payload, raw_password, account_id, None) if payload.provisionClerk else None
    try:
        return _save_provisioned_account(payload, actor, username, email, account_id, raw_password, pw_hash, now_iso, sb, clerk_user_id)
    except Exception:
        if clerk_user_id:
            try:
                if sb is not None:
                    saved = optional_data(sb.table("portal_accounts").select("id").eq("id", account_id).maybe_single().execute())
                else:
                    conn = get_db()
                    try:
                        saved = conn.execute("SELECT id FROM portal_accounts WHERE id = ?", (account_id,)).fetchone()
                    finally:
                        conn.close()
                if not saved:
                    _remove_clerk_user(clerk_user_id)
            except Exception:
                logger.error("Could not confirm whether Clerk account %s was saved.", clerk_user_id)
        raise


def _save_provisioned_account(payload, actor, username, email, account_id, raw_password, pw_hash, now_iso, sb, clerk_user_id) -> dict:
    business_id: str | None = None
    if payload.role == "dhanda_vendor" and sb is not None:
        whatsapp = "".join(c for c in (payload.phone or "") if c.isdigit()) or "910000000000"
        biz_data = {
            "campus_id": "auk",
            "auth_user_id": account_id,
            "business_name": (payload.businessName or payload.fullName).strip(),
            "owner_name": payload.fullName.strip(),
            "owner_email": email,
            "whatsapp": whatsapp,
            "phone": payload.phone.strip() or None,
            "instagram": payload.instagram.strip() or None,
            "website": (payload.website or "").strip() or None,
            "category": (payload.category or "Student Venture").strip(),
            "status": "active",
            "email_verified_at": now_iso,
            "registered_at": now_iso,
            "updated_at": now_iso,
        }
        existing = optional_data(sb.table("dhanda_businesses").select("id").eq("owner_email", email).maybe_single().execute())
        if existing:
            raise HTTPException(status_code=409, detail="A business with this email already exists. Link or resolve it before provisioning.")
        biz_res = sb.table("dhanda_businesses").insert(biz_data).select("id").single().execute().data
        if biz_res and biz_res.get("id"):
            business_id = str(biz_res["id"])
    record = {
        "id": account_id,
        "campus_id": "auk",
        "username": username,
        "email": email,
        "password_hash": pw_hash,
        "role": payload.role,
        "full_name": payload.fullName.strip(),
        "phone": payload.phone.strip(),
        "instagram": payload.instagram.strip(),
        "department": payload.department.strip(),
        "batch": payload.batch.strip(),
        "club_id": payload.clubId,
        "business_id": business_id,
        "status": "active",
        "clerk_user_id": clerk_user_id,
        "created_by": actor,
        "updated_at": now_iso,
    }

    if sb is not None:
        try:
            inserted = sb.table("portal_accounts").insert(record).select("*").single().execute().data
        except Exception:
            if business_id:
                try:
                    saved = optional_data(sb.table("portal_accounts").select("id").eq("id", account_id).maybe_single().execute())
                    if not saved:
                        sb.table("dhanda_businesses").delete().eq("id", business_id).eq("auth_user_id", account_id).execute()
                except Exception:
                    logger.error("Could not clean up incomplete business %s.", business_id)
            raise
        account_dto = _to_account_dto(inserted)
    else:
        conn = get_db()
        try:
            with conn:
                conn.execute(
                    """
                    INSERT INTO portal_accounts (
                        id, campus_id, username, email, password_hash, role, full_name,
                        phone, instagram, department, batch, club_id, business_id,
                        status, clerk_user_id, created_by, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        record["id"], record["campus_id"], record["username"], record["email"],
                        record["password_hash"], record["role"], record["full_name"],
                        record["phone"], record["instagram"], record["department"],
                        record["batch"], record["club_id"], record["business_id"],
                        record["status"], record["clerk_user_id"], record["created_by"], record["updated_at"],
                    ),
                )
                row = conn.execute("SELECT * FROM portal_accounts WHERE id = ?", (account_id,)).fetchone()
            account_dto = _to_account_dto(row)
        finally:
            conn.close()

    if payload.role == "club_lead" and payload.clubId and sb is not None:
        try:
            sb.table("clubs").update({
                "lead": payload.fullName.strip(), "lead_email": email, "last_updated": now_iso,
            }).eq("id", payload.clubId).eq("campus_id", "auk").execute()
        except Exception:
            logger.warning("Could not update club contact for %s.", payload.clubId)

    if payload.applicationId:
        try:
            mark_application_status(payload.applicationId, "provisioned", actor)
        except Exception:
            logger.warning("Could not mark onboarding application %s as provisioned.", payload.applicationId)

    return {"account": account_dto, "temporaryPassword": raw_password}


def update_account_status(account_id: str, new_status: str) -> dict | None:
    now_iso = datetime.now(timezone.utc).isoformat()
    sb = optional_supabase_client()
    if sb is not None:
        updated = optional_data((
            sb.table("portal_accounts")
            .update({"status": new_status, "updated_at": now_iso})
            .eq("id", account_id)
            .select("*")
            .maybe_single()
            .execute()
        ))
        if not updated:
            return None
        if updated.get("business_id"):
            try:
                sb.table("dhanda_businesses").update({"status": new_status, "updated_at": now_iso}).eq("id", updated["business_id"]).execute()
            except Exception:
                pass
        _sync_clerk_ban(updated.get("clerk_user_id"), new_status)
        return _to_account_dto(updated)

    conn = get_db()
    try:
        with conn:
            cur = conn.execute(
                "UPDATE portal_accounts SET status = ?, updated_at = ? WHERE id = ?",
                (new_status, now_iso, account_id),
            )
            if cur.rowcount == 0:
                return None
            row = conn.execute("SELECT * FROM portal_accounts WHERE id = ?", (account_id,)).fetchone()
        return _to_account_dto(row) if row else None
    finally:
        conn.close()


def reset_account_password(account_id: str, new_password: str | None) -> str | None:
    raw_password = new_password or generate_temp_password()
    pw_hash = hash_password(raw_password)
    now_iso = datetime.now(timezone.utc).isoformat()
    sb = optional_supabase_client()
    if sb is not None:
        account = optional_data(sb.table("portal_accounts").select("clerk_user_id").eq("id", account_id).maybe_single().execute())
    else:
        conn = get_db()
        try:
            row = conn.execute("SELECT clerk_user_id FROM portal_accounts WHERE id = ?", (account_id,)).fetchone()
            account = dict(row) if row else None
        finally:
            conn.close()
    if account is None:
        return None
    if get_settings().clerk_enabled and account.get("clerk_user_id"):
        secret = get_settings().clerk_secret_key
        if not secret:
            raise HTTPException(status_code=503, detail="Clerk password reset is not configured.")
        try:
            response = httpx.patch(
                f"https://api.clerk.com/v1/users/{account['clerk_user_id']}",
                headers={"Authorization": f"Bearer {secret}"},
                json={"password": raw_password, "sign_out_of_other_sessions": True}, timeout=15,
            )
            response.raise_for_status()
        except Exception as exc:
            raise HTTPException(status_code=502, detail="Clerk password reset failed. The local password was not changed.") from exc
    if sb is not None:
        res = optional_data((
            sb.table("portal_accounts")
            .update({"password_hash": pw_hash, "updated_at": now_iso})
            .eq("id", account_id)
            .select("id")
            .maybe_single()
            .execute()
        ))
        return raw_password if res else None

    conn = get_db()
    try:
        with conn:
            cur = conn.execute(
                "UPDATE portal_accounts SET password_hash = ?, updated_at = ? WHERE id = ?",
                (pw_hash, now_iso, account_id),
            )
            if cur.rowcount == 0:
                return None
        return raw_password
    finally:
        conn.close()
