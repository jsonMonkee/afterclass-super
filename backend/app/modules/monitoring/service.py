from __future__ import annotations

import json
import logging
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from app.core.local_db import get_db
from app.core.supabase import optional_data, optional_supabase_client

logger = logging.getLogger("afterclass.monitoring")


def record_activity(
    *,
    method: str,
    path: str,
    action: str,
    status_code: int,
    duration_ms: int = 0,
    user: dict | None = None,
    metadata: dict | None = None,
) -> None:
    entry = {
        "id": uuid4().hex,
        "campus_id": (user or {}).get("campusId") or "auk",
        "user_id": (user or {}).get("id"),
        "username": (user or {}).get("username"),
        "role": (user or {}).get("role"),
        "club_id": (user or {}).get("clubId"),
        "business_id": (user or {}).get("businessId"),
        "method": method[:12],
        "path": path[:300],
        "action": action[:300],
        "status_code": int(status_code),
        "duration_ms": int(max(0, duration_ms)),
        "metadata": metadata or {},
    }
    try:
        sb = optional_supabase_client()
        if sb is not None:
            sb.table("portal_activity_logs").insert(entry).execute()
            return
        conn = get_db()
        try:
            with conn:
                conn.execute(
                    """
                    INSERT INTO portal_activity_logs (
                        id, campus_id, user_id, username, role, club_id, business_id,
                        method, path, action, status_code, duration_ms, metadata
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        entry["id"], entry["campus_id"], entry["user_id"], entry["username"],
                        entry["role"], entry["club_id"], entry["business_id"], entry["method"],
                        entry["path"], entry["action"], entry["status_code"], entry["duration_ms"],
                        json.dumps(entry["metadata"]),
                    ),
                )
        finally:
            conn.close()
    except Exception:
        logger.debug("Could not persist activity telemetry entry.", exc_info=True)


def record_error(
    *,
    method: str,
    path: str,
    status_code: int,
    error_type: str,
    message: str,
    user: dict | None = None,
) -> None:
    entry = {
        "id": uuid4().hex,
        "campus_id": (user or {}).get("campusId") or "auk",
        "user_id": (user or {}).get("id"),
        "username": (user or {}).get("username"),
        "role": (user or {}).get("role"),
        "method": method[:12],
        "path": path[:300],
        "status_code": int(status_code),
        "error_type": error_type[:80],
        "message": message[:1000],
    }
    try:
        sb = optional_supabase_client()
        if sb is not None:
            sb.table("portal_error_logs").insert(entry).execute()
            return
        conn = get_db()
        try:
            with conn:
                conn.execute(
                    """
                    INSERT INTO portal_error_logs (
                        id, campus_id, user_id, username, role, method, path, status_code, error_type, message
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        entry["id"], entry["campus_id"], entry["user_id"], entry["username"],
                        entry["role"], entry["method"], entry["path"], entry["status_code"],
                        entry["error_type"], entry["message"],
                    ),
                )
        finally:
            conn.close()
    except Exception:
        logger.debug("Could not persist error telemetry entry.", exc_info=True)


def list_logs(kind: str = "activity", limit: int = 50, role: str | None = None, club_id: str | None = None) -> list[dict]:
    table = "portal_error_logs" if kind == "errors" else "portal_activity_logs"
    sb = optional_supabase_client()
    if sb is not None:
        query = sb.table(table).select("*")
        if role:
            query = query.eq("role", role)
        if club_id and kind != "errors":
            query = query.eq("club_id", club_id)
        return query.order("created_at", desc=True).limit(limit).execute().data or []

    conn = get_db()
    try:
        clauses, params = [], []
        if role:
            clauses.append("role = ?")
            params.append(role)
        if club_id and kind != "errors":
            clauses.append("club_id = ?")
            params.append(club_id)
        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        rows = conn.execute(
            f"SELECT * FROM {table} {where} ORDER BY created_at DESC, rowid DESC LIMIT ?",
            (*params, limit),
        ).fetchall()
        result = []
        for row in rows:
            item = dict(row)
            if isinstance(item.get("metadata"), str):
                try:
                    item["metadata"] = json.loads(item["metadata"])
                except Exception:
                    item["metadata"] = {}
            result.append(item)
        return result
    finally:
        conn.close()


def monitoring_overview() -> dict:
    sb = optional_supabase_client()
    since_24h = (datetime.now(timezone.utc) - timedelta(hours=24)).isoformat()

    if sb is not None:
        accounts = sb.table("portal_accounts").select("*").eq("campus_id", "auk").execute().data or []
        events = sb.table("events").select("id,club_id,status,created_at,created_by").eq("campus_id", "auk").execute().data or []
        errors_24h = sb.table("portal_error_logs").select("id").gte("created_at", since_24h).execute().data or []
        activity_24h = sb.table("portal_activity_logs").select("id,username,role,club_id,action,created_at").gte("created_at", since_24h).execute().data or []
        feedback_open = sb.table("pilot_feedback").select("id").eq("status", "open").execute().data or []
        businesses = sb.table("dhanda_businesses").select("id,business_name,status,updated_at").eq("campus_id", "auk").execute().data or []
    else:
        conn = get_db()
        try:
            accounts = [dict(r) for r in conn.execute("SELECT * FROM portal_accounts").fetchall()]
            events = [dict(r) for r in conn.execute("SELECT id,club_id,status,created_at,created_by FROM events").fetchall()]
            errors_24h = conn.execute("SELECT id FROM portal_error_logs WHERE created_at >= ?", (since_24h,)).fetchall()
            activity_24h = [dict(r) for r in conn.execute("SELECT id,username,role,club_id,action,created_at FROM portal_activity_logs WHERE created_at >= ?", (since_24h,)).fetchall()]
            feedback_open = conn.execute("SELECT id FROM pilot_feedback WHERE status = 'open'").fetchall()
            businesses = []
        finally:
            conn.close()

    club_leaders = [a for a in accounts if a.get("role") == "club_lead"]
    dhanda_owners = [a for a in accounts if a.get("role") == "dhanda_vendor"]

    club_stats = []
    for leader in club_leaders:
        cid = leader.get("club_id")
        uname = leader.get("username")
        club_events = [e for e in events if (cid and e.get("club_id") == cid) or e.get("created_by") == uname]
        club_actions = [a for a in activity_24h if a.get("username") == uname or (cid and a.get("club_id") == cid)]
        club_stats.append({
            "accountId": leader["id"],
            "username": uname,
            "fullName": leader["full_name"],
            "clubId": cid,
            "status": leader.get("status") or "active",
            "lastLoginAt": leader.get("last_login_at"),
            "actions24h": len(club_actions),
            "eventsSubmitted": len(club_events),
            "eventsApproved": sum(1 for e in club_events if e.get("status") == "approved"),
            "eventsPending": sum(1 for e in club_events if e.get("status") == "pending"),
            "eventsRejected": sum(1 for e in club_events if e.get("status") == "rejected"),
        })

    return {
        "summary": {
            "totalClubAccounts": len(club_leaders),
            "activeClubAccounts": sum(1 for a in club_leaders if a.get("status") == "active"),
            "totalDhandaAccounts": len(dhanda_owners),
            "activeDhandaStores": sum(1 for b in businesses if b.get("status") == "active") if businesses else sum(1 for a in dhanda_owners if a.get("status") == "active"),
            "pendingEvents": sum(1 for e in events if e.get("status") == "pending"),
            "approvedEvents": sum(1 for e in events if e.get("status") == "approved"),
            "actions24h": len(activity_24h),
            "errors24h": len(errors_24h),
            "openFeedback": len(feedback_open),
        },
        "clubPilot": club_stats,
        "businesses": businesses,
    }


def create_feedback(*, user: dict, category: str, message: str, page_url: str | None) -> dict:
    item = {
        "id": f"fb-{uuid4().hex[:10]}",
        "campus_id": user.get("campusId") or "auk",
        "user_id": user.get("id"),
        "username": user.get("username") or user.get("email") or user.get("role", "user"),
        "role": user.get("role", "unknown"),
        "club_id": user.get("clubId"),
        "business_id": user.get("businessId"),
        "category": category,
        "message": message.strip(),
        "page_url": (page_url or "").strip() or None,
        "status": "open",
    }
    sb = optional_supabase_client()
    if sb is not None:
        return sb.table("pilot_feedback").insert(item).select("*").single().execute().data

    conn = get_db()
    try:
        with conn:
            conn.execute(
                """
                INSERT INTO pilot_feedback (
                    id, campus_id, user_id, username, role, club_id, business_id, category, message, page_url, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    item["id"], item["campus_id"], item["user_id"], item["username"], item["role"],
                    item["club_id"], item["business_id"], item["category"], item["message"],
                    item["page_url"], item["status"],
                ),
            )
            row = conn.execute("SELECT * FROM pilot_feedback WHERE id = ?", (item["id"],)).fetchone()
        return dict(row)
    finally:
        conn.close()


def list_feedback(status_filter: str | None = None) -> list[dict]:
    sb = optional_supabase_client()
    if sb is not None:
        query = sb.table("pilot_feedback").select("*").eq("campus_id", "auk")
        if status_filter:
            query = query.eq("status", status_filter)
        return query.order("created_at", desc=True).execute().data or []

    conn = get_db()
    try:
        if status_filter:
            rows = conn.execute("SELECT * FROM pilot_feedback WHERE status = ? ORDER BY created_at DESC", (status_filter,)).fetchall()
        else:
            rows = conn.execute("SELECT * FROM pilot_feedback ORDER BY created_at DESC").fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def update_feedback_status(feedback_id: str, new_status: str) -> dict | None:
    sb = optional_supabase_client()
    if sb is not None:
        return optional_data((
            sb.table("pilot_feedback")
            .update({"status": new_status})
            .eq("id", feedback_id)
            .select("*")
            .maybe_single()
            .execute()
        ))
    conn = get_db()
    try:
        with conn:
            cur = conn.execute("UPDATE pilot_feedback SET status = ? WHERE id = ?", (new_status, feedback_id))
            if cur.rowcount == 0:
                return None
            row = conn.execute("SELECT * FROM pilot_feedback WHERE id = ?", (feedback_id,)).fetchone()
        return dict(row) if row else None
    finally:
        conn.close()
