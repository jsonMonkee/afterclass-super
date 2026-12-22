import csv
import io
import re
from fastapi import APIRouter, Depends, Query, Response
from pydantic import BaseModel, Field

from app.core.audit import record_audit
from app.core.config import get_settings
from app.core.local_db import get_db
from app.core.security import require_superadmin
from app.core.supabase import SupabaseNotConfigured, get_supabase_client, optional_supabase_client
from app.modules.socials.service import platform_configuration

router = APIRouter(prefix="/admin", tags=["admin"])


class EventFeatureRequest(BaseModel):
    title: str = Field(min_length=2, max_length=300)
    featured: bool


@router.get("/status", dependencies=[Depends(require_superadmin)])
def admin_status() -> dict:
    settings = get_settings()
    supabase_reachable = False
    supabase_error = None
    try:
        client = get_supabase_client()
        client.table("campuses").select("id").limit(1).execute()
        supabase_reachable = True
    except SupabaseNotConfigured:
        supabase_error = "Supabase credentials are not configured."
    except Exception:
        supabase_error = "Supabase credentials are configured, but the database could not be reached."

    return {
        "success": True,
        "environment": settings.app_env,
        "storageBackend": "supabase" if supabase_reachable else "sqlite-local",
        "localPersistence": True,
        "allowedOrigins": settings.allowed_origins,
        "clerkConfigured": settings.clerk_configured,
        "supabase": {
            "configured": bool(settings.supabase_url and (settings.supabase_secret_key or settings.supabase_service_role_key)),
            "reachable": supabase_reachable,
            "error": supabase_error,
        },
        "razorpayConfigured": bool(settings.razorpay_key_id and settings.razorpay_key_secret),
        "groqConfigured": bool(settings.groq_api_key),
        "socials": platform_configuration(settings),
    }


@router.get("/events", dependencies=[Depends(require_superadmin)])
def event_states() -> dict:
    conn = get_db()
    try:
        states = [dict(row) for row in conn.execute("SELECT * FROM event_admin_states ORDER BY title").fetchall()]
        counts = {
            row["event_id"]: row["count"]
            for row in conn.execute(
                "SELECT event_id, COUNT(*) AS count FROM event_registrations WHERE status = 'confirmed' GROUP BY event_id"
            ).fetchall()
        }
        for state in states:
            state["featured"] = bool(state["featured"])
            state["registrations"] = counts.get(state["event_id"], 0)
        return {"success": True, "events": states}
    finally:
        conn.close()


@router.post("/events/{event_id}/feature", dependencies=[Depends(require_superadmin)])
def feature_event(event_id: str, payload: EventFeatureRequest) -> dict:
    sb = optional_supabase_client()
    if sb is not None:
        try:
            sb.table("events").update({"featured": payload.featured}).eq("id", event_id).execute()
        except Exception:
            pass

    conn = get_db()
    try:
        with conn:
            conn.execute(
                """INSERT INTO event_admin_states (event_id, title, featured, updated_at)
                VALUES (?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(event_id) DO UPDATE SET title = excluded.title, featured = excluded.featured,
                updated_at = CURRENT_TIMESTAMP""",
                (event_id[:80], payload.title.strip(), int(payload.featured)),
            )
            conn.execute("UPDATE events SET featured = ? WHERE id = ?", (int(payload.featured), event_id))
        record_audit(
            actor="superadmin",
            action=f"{'Featured' if payload.featured else 'Unfeatured'} event: {payload.title.strip()}",
            category="Events",
            resource_id=event_id,
        )
        return {"success": True, "eventId": event_id, "featured": payload.featured}
    finally:
        conn.close()


@router.get("/events/{event_id}/registrations.csv", dependencies=[Depends(require_superadmin)])
def export_registrations(event_id: str) -> Response:
    conn = get_db()
    try:
        rows = conn.execute(
            "SELECT student_name, student_email, status, created_at FROM event_registrations WHERE event_id = ? ORDER BY created_at",
            (event_id,),
        ).fetchall()
    finally:
        conn.close()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Student name", "Student email", "Status", "Registered at"])
    for row in rows:
        writer.writerow([
            "'" + value if value.startswith(("=", "+", "-", "@")) else value
            for value in row
        ])
    return Response(
        content=output.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{re.sub(r"[^A-Za-z0-9_-]", "_", event_id)}-registrations.csv"'},
    )


@router.get("/audit", dependencies=[Depends(require_superadmin)])
def audit_history(limit: int = Query(default=30, ge=1, le=100)) -> dict:
    sb = optional_supabase_client()
    if sb is not None:
        rows = sb.table("admin_audit_logs").select("*").order("created_at", desc=True).limit(limit).execute().data or []
        return {"success": True, "audit": rows}

    conn = get_db()
    try:
        rows = [dict(row) for row in conn.execute(
            "SELECT * FROM admin_audit_logs ORDER BY created_at DESC, rowid DESC LIMIT ?", (limit,)
        ).fetchall()]
        return {"success": True, "audit": rows}
    finally:
        conn.close()


class SubmissionStatusUpdate(BaseModel):
    status: str = Field(pattern="^(pending|approved|rejected)$")


@router.get("/submissions", dependencies=[Depends(require_superadmin)])
def list_profile_submissions(status: str = Query(default="all", pattern="^(all|pending|approved|rejected)$")) -> dict:
    sb = optional_supabase_client()
    if sb is None:
        return {"success": True, "submissions": [], "note": "Supabase is not configured."}
    try:
        query = sb.table("profile_submissions").select("*").order("created_at", desc=True).limit(100)
        if status != "all":
            query = query.eq("status", status)
        rows = query.execute().data or []
        return {"success": True, "submissions": rows}
    except Exception as exc:
        return {"success": True, "submissions": [], "error": str(exc)}


def _sync_dhanda_submission(sb, sub: dict, new_status: str) -> None:
    listing_id = f"sub-{sub['id']}"
    if new_status == "approved":
        category = (sub.get("category") or "Student Venture").strip()
        row = {
            "id": listing_id,
            "campus_id": "auk",
            "title": (sub.get("organization") or sub.get("name") or "Student Venture").strip(),
            "seller_name": (sub.get("name") or "").strip(),
            "category": category,
            "price": 0,
            "price_unit": (sub.get("price_range") or "").strip()[:80] or None,
            "badge": "VERIFIED",
            "description": (sub.get("description") or sub.get("tagline") or "").strip()[:1500] or None,
            "tags": [category],
            "image_url": (sub.get("cover_image_url") or sub.get("logo_url") or "").strip() or None,
            "verified_student": True,
            "escrow_shield": False,
            "contact_number": (sub.get("whatsapp") or "").strip()[:30] or None,
            "status": "active",
        }
        sb.table("dhanda_listings").upsert(row, on_conflict="id").execute()
    else:
        sb.table("dhanda_listings").update({"status": "removed"}).eq("id", listing_id).execute()


@router.patch("/submissions/{submission_id}", dependencies=[Depends(require_superadmin)])
def update_profile_submission(submission_id: str, payload: SubmissionStatusUpdate) -> dict:
    sb = optional_supabase_client()
    if sb is None:
        return {"success": False, "error": "Supabase is not configured."}
    try:
        res = sb.table("profile_submissions").update({"status": payload.status}).eq("id", submission_id).execute()
        rows = res.data or []
        if rows and (rows[0].get("profile_type") or "").lower() == "dhanda":
            _sync_dhanda_submission(sb, rows[0], payload.status)
        record_audit(
            actor="superadmin",
            action=f"Marked profile submission {submission_id} as {payload.status}",
            category="Submissions",
            resource_id=submission_id,
        )
        return {"success": True, "id": submission_id, "status": payload.status, "data": rows}
    except Exception as exc:
        return {"success": False, "error": str(exc)}
