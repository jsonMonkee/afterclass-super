from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, status
from pydantic import BaseModel, Field

from app.core.audit import record_audit
from app.core.config import get_settings
from app.core.local_db import get_db
from app.core.security import require_session, require_superadmin, require_webhook_secret
from app.core.rate_limit import client_ip, webhook_limiter
from app.core.storage_urls import resolve_rows_images
from app.core.supabase import optional_data, optional_supabase_client

router = APIRouter(prefix="/events", tags=["events"])


class EventCreateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=160)
    description: str = Field("", max_length=2000)
    organizer: str = Field(..., min_length=2, max_length=120)
    clubId: Optional[str] = Field(None, max_length=80)
    date: str = Field(..., min_length=2, max_length=80)
    time: str = Field(..., min_length=2, max_length=80)
    location: str = Field(..., min_length=2, max_length=160)
    redirectUrl: Optional[str] = Field("", max_length=500)
    image: Optional[str] = Field("", max_length=1000)
    imageAspect: str = Field("16:9", max_length=16)
    accentColor: str = Field("#E11D48", max_length=20)
    badge: str = Field("CAMPUS EVENT", max_length=40)


class EventUpdateRequest(BaseModel):
    title: Optional[str] = Field(None, min_length=2, max_length=160)
    description: Optional[str] = Field(None, max_length=2000)
    organizer: Optional[str] = Field(None, min_length=2, max_length=120)
    clubId: Optional[str] = Field(None, max_length=80)
    date: Optional[str] = Field(None, min_length=2, max_length=80)
    time: Optional[str] = Field(None, min_length=2, max_length=80)
    location: Optional[str] = Field(None, min_length=2, max_length=160)
    redirectUrl: Optional[str] = Field(None, max_length=500)
    image: Optional[str] = Field(None, max_length=1000)
    imageAspect: Optional[str] = Field(None, max_length=16)
    accentColor: Optional[str] = Field(None, max_length=20)
    badge: Optional[str] = Field(None, max_length=40)
    featured: Optional[bool] = None


class EventRejectRequest(BaseModel):
    reason: str = Field("Needs updates before publishing.", min_length=2, max_length=500)


class EventFeatureToggleRequest(BaseModel):
    featured: bool


class EventApproveAndShareRequest(BaseModel):
    platforms: list[str] = Field(default_factory=list)
    caption: Optional[str] = Field(default=None, max_length=3000)
    redditTitle: Optional[str] = Field(default=None, max_length=300)
    subreddit: Optional[str] = Field(default=None, max_length=100)


def _row_to_event(row) -> dict:
    data = dict(row) if not isinstance(row, dict) else row
    return {
        "id": data["id"],
        "campusId": data.get("campus_id") or "auk",
        "title": data["title"],
        "description": data.get("description") or "",
        "organizer": data["organizer"],
        "clubId": data.get("club_id"),
        "date": data["date"],
        "time": data["time"],
        "location": data["location"],
        "redirectUrl": data.get("redirect_url") or "",
        "image": data.get("image") or "",
        "imageAspect": data.get("image_aspect") or "16:9",
        "accentColor": data.get("accent_color") or "#E11D48",
        "badge": data.get("badge") or "CAMPUS EVENT",
        "status": data.get("status") or "approved",
        "rejectionReason": data.get("rejection_reason"),
        "featured": bool(data.get("featured", False)),
        "createdBy": data.get("created_by") or "",
        "reviewedBy": data.get("reviewed_by"),
        "reviewedAt": data.get("reviewed_at"),
        "createdAt": data.get("created_at"),
        "updatedAt": data.get("updated_at"),
    }


def _require_event_publisher(session: dict) -> dict:
    if session.get("role") not in {"superadmin", "club_lead"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Club Leaders and Super Admins can manage events.",
        )
    return session


def _fetch_event(event_id: str) -> dict | None:
    sb = optional_supabase_client()
    if sb is not None:
        return optional_data(sb.table("events").select("*").eq("id", event_id).maybe_single().execute())
    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
        return dict(row) if row else None
    finally:
        conn.close()


@router.get("")
def list_events(
    request: Request,
    include_pending: bool = False,
    club_id: Optional[str] = Query(default=None, max_length=80),
    featured: Optional[bool] = Query(default=None),
    campus_id: str = Query(default="auk", max_length=20),
) -> dict:
    if include_pending:
        require_superadmin(request)
    sb = optional_supabase_client()
    if sb is not None:
        query = sb.table("events").select("*").eq("campus_id", campus_id)
        if not include_pending:
            query = query.eq("status", "approved")
        if club_id:
            query = query.eq("club_id", club_id)
        if featured is not None:
            query = query.eq("featured", featured)
        rows = query.order("created_at", desc=True).execute().data or []
        rows = resolve_rows_images(sb, rows, ("image",))
        items = [_row_to_event(r) for r in rows]
        return {"success": True, "count": len(items), "data": items}

    conn = get_db()
    try:
        clauses = ["campus_id = ?"]
        params: list = [campus_id]
        if not include_pending:
            clauses.append("status = 'approved'")
        if club_id:
            clauses.append("club_id = ?")
            params.append(club_id)
        if featured is not None:
            clauses.append("featured = ?")
            params.append(int(featured))
        sql = f"SELECT * FROM events WHERE {' AND '.join(clauses)} ORDER BY created_at DESC"
        rows = conn.execute(sql, params).fetchall()
        items = [_row_to_event(r) for r in rows]
        return {"success": True, "count": len(items), "data": items}
    finally:
        conn.close()


@router.get("/mine")
def list_my_events(session: dict = Depends(require_session)) -> dict:
    _require_event_publisher(session)
    role = session.get("role")
    club_id = session.get("clubId")
    username = session.get("username")

    sb = optional_supabase_client()
    if sb is not None:
        query = sb.table("events").select("*").eq("campus_id", session.get("campusId") or "auk")
        if role != "superadmin":
            if club_id:
                query = query.eq("club_id", club_id)
            elif username:
                query = query.eq("created_by", username)
        rows = query.order("created_at", desc=True).execute().data or []
        rows = resolve_rows_images(sb, rows, ("image",))
        items = [_row_to_event(r) for r in rows]
        return {"success": True, "count": len(items), "data": items}

    conn = get_db()
    try:
        if role == "superadmin":
            rows = conn.execute("SELECT * FROM events ORDER BY created_at DESC").fetchall()
        elif club_id:
            rows = conn.execute(
                "SELECT * FROM events WHERE club_id = ? OR created_by = ? ORDER BY created_at DESC",
                (club_id, username or ""),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM events WHERE created_by = ? ORDER BY created_at DESC",
                (username or "",),
            ).fetchall()
        items = [_row_to_event(r) for r in rows]
        return {"success": True, "count": len(items), "data": items}
    finally:
        conn.close()


@router.post("", status_code=status.HTTP_201_CREATED)
def create_event(
    payload: EventCreateRequest,
    session: dict = Depends(require_session),
) -> dict:
    _require_event_publisher(session)
    event_id = f"evt-{uuid.uuid4().hex[:10]}"
    role = session.get("role", "")
    if role == "club_lead" and not session.get("clubId"):
        raise HTTPException(status_code=403, detail="A club must be assigned before submitting events.")
    club_id = session.get("clubId") if role == "club_lead" else (payload.clubId or "")
    actor = session.get("username") or role
    event_status = "approved" if role == "superadmin" else "pending"
    now_iso = datetime.now(timezone.utc).isoformat()
    record = {
        "id": event_id,
        "campus_id": session.get("campusId") or "auk",
        "title": payload.title.strip(),
        "description": payload.description.strip(),
        "organizer": payload.organizer.strip(),
        "club_id": club_id or "",
        "date": payload.date.strip(),
        "time": payload.time.strip(),
        "location": payload.location.strip(),
        "redirect_url": (payload.redirectUrl or "").strip(),
        "image": (payload.image or "").strip(),
        "image_aspect": (payload.imageAspect or "16:9").strip(),
        "accent_color": payload.accentColor.strip() or "#E11D48",
        "badge": payload.badge.strip() or "CAMPUS EVENT",
        "status": event_status,
        "featured": False,
        "created_by": actor,
        "updated_at": now_iso,
    }

    sb = optional_supabase_client()
    if sb is not None:
        inserted = sb.table("events").insert(record).select("*").single().execute().data
        event_data = _row_to_event(inserted)
    else:
        conn = get_db()
        try:
            with conn:
                conn.execute(
                    """
                    INSERT INTO events (
                        id, campus_id, title, description, organizer, club_id, date, time,
                        location, redirect_url, image, image_aspect, accent_color, badge,
                        status, featured, created_by, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        record["id"], record["campus_id"], record["title"], record["description"],
                        record["organizer"], record["club_id"], record["date"], record["time"],
                        record["location"], record["redirect_url"], record["image"], record["image_aspect"],
                        record["accent_color"], record["badge"], record["status"], 0,
                        record["created_by"], record["updated_at"],
                    ),
                )
                row = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
            event_data = _row_to_event(row)
        finally:
            conn.close()

    record_audit(
        actor=actor,
        action=f"{'Published' if event_status == 'approved' else 'Submitted'} event '{record['title']}'",
        category="events",
        resource_id=event_id,
    )
    return {"success": True, "data": event_data}


@router.patch("/{event_id}")
def update_event(
    event_id: str,
    payload: EventUpdateRequest,
    session: dict = Depends(require_session),
) -> dict:
    _require_event_publisher(session)
    existing = _fetch_event(event_id)
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
    is_superadmin = session.get("role") == "superadmin"
    if not is_superadmin and (not session.get("clubId") or existing.get("club_id") != session.get("clubId")):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Club Leaders can only edit their own club's events.",
        )

    now_iso = datetime.now(timezone.utc).isoformat()
    updates: dict = {
        "title": payload.title.strip() if payload.title is not None else existing["title"],
        "description": payload.description.strip() if payload.description is not None else existing.get("description", ""),
        "organizer": payload.organizer.strip() if payload.organizer is not None else existing["organizer"],
        "date": payload.date.strip() if payload.date is not None else existing["date"],
        "time": payload.time.strip() if payload.time is not None else existing["time"],
        "location": payload.location.strip() if payload.location is not None else existing["location"],
        "redirect_url": payload.redirectUrl.strip() if payload.redirectUrl is not None else (existing.get("redirect_url") or ""),
        "image": payload.image.strip() if payload.image is not None else (existing.get("image") or ""),
        "image_aspect": payload.imageAspect.strip() if payload.imageAspect is not None else (existing.get("image_aspect") or "16:9"),
        "accent_color": payload.accentColor.strip() if payload.accentColor is not None else (existing.get("accent_color") or "#E11D48"),
        "badge": payload.badge.strip() if payload.badge is not None else (existing.get("badge") or "CAMPUS EVENT"),
        "updated_at": now_iso,
    }
    if is_superadmin:
        if payload.clubId is not None:
            updates["club_id"] = payload.clubId.strip()
        if payload.featured is not None:
            updates["featured"] = payload.featured
    elif existing.get("status") in {"rejected", "approved"}:
        updates["status"] = "pending"
        updates["rejection_reason"] = None
        updates["reviewed_by"] = None
        updates["reviewed_at"] = None

    sb = optional_supabase_client()
    if sb is not None:
        updated = sb.table("events").update(updates).eq("id", event_id).select("*").single().execute().data
        event_data = _row_to_event(updated)
    else:
        conn = get_db()
        try:
            db_updates = {**updates}
            if "featured" in db_updates:
                db_updates["featured"] = int(bool(db_updates["featured"]))
            columns = ", ".join(f"{col} = ?" for col in db_updates)
            values = [*db_updates.values(), event_id]
            with conn:
                conn.execute(f"UPDATE events SET {columns} WHERE id = ?", values)
                row = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
            event_data = _row_to_event(row)
        finally:
            conn.close()

    record_audit(
        actor=session.get("username") or session.get("role", ""),
        action=f"Updated event '{updates['title']}'",
        category="events",
        resource_id=event_id,
    )
    return {"success": True, "data": event_data}


def _set_review_status(event_id: str, session: dict, new_status: str, reason: str | None = None) -> dict:
    if session.get("role") != "superadmin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Super Admins can review events.",
        )
    existing = _fetch_event(event_id)
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")

    reviewer = session.get("username") or "superadmin"
    now_iso = datetime.now(timezone.utc).isoformat()
    updates = {
        "status": new_status,
        "rejection_reason": reason.strip() if reason else None,
        "reviewed_by": reviewer,
        "reviewed_at": now_iso,
        "updated_at": now_iso,
    }
    sb = optional_supabase_client()
    if sb is not None:
        updated = sb.table("events").update(updates).eq("id", event_id).select("*").single().execute().data
        event_data = _row_to_event(updated)
    else:
        conn = get_db()
        try:
            with conn:
                conn.execute(
                    "UPDATE events SET status = ?, rejection_reason = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE id = ?",
                    (updates["status"], updates["rejection_reason"], reviewer, now_iso, now_iso, event_id),
                )
                row = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
            event_data = _row_to_event(row)
        finally:
            conn.close()

    verb = "Approved" if new_status == "approved" else "Rejected"
    record_audit(
        actor=reviewer,
        action=f"{verb} event '{existing['title']}'",
        category="events",
        resource_id=event_id,
    )
    return {"success": True, "data": event_data}


@router.post("/{event_id}/approve")
def approve_event(event_id: str, session: dict = Depends(require_session)) -> dict:
    return _set_review_status(event_id, session, "approved", None)


@router.post("/{event_id}/approve-and-share")
def approve_and_share_event(
    event_id: str,
    payload: EventApproveAndShareRequest,
    session: dict = Depends(require_session),
) -> dict:
    result = _set_review_status(event_id, session, "approved", None)
    event = result["data"]
    social_result = None
    if payload.platforms:
        from app.modules.socials.schemas import InstagramPublishRequest, SocialBroadcastRequest
        from app.modules.socials.service import publish_broadcast, publish_instagram

        caption = (payload.caption or f"{event['title']} — {event['date']} ({event['time']}) at {event['location']}").strip()
        text_platforms = [p for p in payload.platforms if p in {"twitter", "threads", "linkedin", "reddit"}]
        results = {}
        if text_platforms:
            results["broadcast"] = publish_broadcast(
                SocialBroadcastRequest(
                    text=caption[:280] if "twitter" in text_platforms else caption,
                    platforms=text_platforms,
                    reddit_title=payload.redditTitle or event["title"],
                    subreddit=payload.subreddit or "amityuniversity",
                    client_request_id=f"event-approve-{event_id}",
                )
            )
        if "instagram" in payload.platforms and event.get("image"):
            results["instagram"] = publish_instagram(
                InstagramPublishRequest(
                    caption=caption[:2200],
                    image_url=event["image"],
                    client_request_id=f"event-approve-ig-{event_id}",
                )
            )
        social_result = results
    return {"success": True, "data": event, "social": social_result}


@router.post("/{event_id}/reject")
def reject_event(
    event_id: str,
    payload: EventRejectRequest,
    session: dict = Depends(require_session),
) -> dict:
    return _set_review_status(event_id, session, "rejected", payload.reason)


@router.post("/{event_id}/feature")
def toggle_feature_event(
    event_id: str,
    payload: EventFeatureToggleRequest,
    session: dict = Depends(require_session),
) -> dict:
    if session.get("role") != "superadmin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only Super Admins can feature events.")
    existing = _fetch_event(event_id)
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
    now_iso = datetime.now(timezone.utc).isoformat()
    sb = optional_supabase_client()
    if sb is not None:
        updated = sb.table("events").update({"featured": payload.featured, "updated_at": now_iso}).eq("id", event_id).select("*").single().execute().data
        event_data = _row_to_event(updated)
    else:
        conn = get_db()
        try:
            with conn:
                conn.execute(
                    "UPDATE events SET featured = ?, updated_at = ? WHERE id = ?",
                    (int(payload.featured), now_iso, event_id),
                )
                row = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
            event_data = _row_to_event(row)
        finally:
            conn.close()
    record_audit(
        actor=session.get("username") or "superadmin",
        action=f"{'Featured' if payload.featured else 'Unfeatured'} event '{existing['title']}'",
        category="events",
        resource_id=event_id,
    )
    return {"success": True, "data": event_data}


@router.delete("/{event_id}")
def delete_event(
    event_id: str,
    session: dict = Depends(require_session),
) -> dict:
    _require_event_publisher(session)
    existing = _fetch_event(event_id)
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
    if session.get("role") == "club_lead" and (not session.get("clubId") or existing.get("club_id") != session.get("clubId")):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Club Leaders can only delete their own club's events.",
        )

    sb = optional_supabase_client()
    if sb is not None:
        sb.table("events").delete().eq("id", event_id).execute()
    else:
        conn = get_db()
        try:
            with conn:
                conn.execute("DELETE FROM events WHERE id = ?", (event_id,))
        finally:
            conn.close()

    record_audit(
        actor=session.get("username") or session.get("role", ""),
        action=f"Deleted event '{existing['title']}'",
        category="events",
        resource_id=event_id,
    )
    return {"success": True, "deletedId": event_id}


@router.post("/webhook", status_code=status.HTTP_201_CREATED)
def ingest_event_webhook(
    payload: EventCreateRequest,
    request: Request,
    x_webhook_token: Optional[str] = Header(None, alias="X-Webhook-Token"),
) -> dict:
    webhook_limiter.check(f"events:{client_ip(request)}")
    require_webhook_secret(x_webhook_token, get_settings().events_webhook_secret)
    event_id = f"evt-{uuid.uuid4().hex[:10]}"
    now_iso = datetime.now(timezone.utc).isoformat()
    record = {
        "id": event_id,
        "campus_id": "auk",
        "title": payload.title.strip(),
        "description": payload.description.strip(),
        "organizer": payload.organizer.strip(),
        "club_id": payload.clubId or "",
        "date": payload.date.strip(),
        "time": payload.time.strip(),
        "location": payload.location.strip(),
        "redirect_url": (payload.redirectUrl or "").strip(),
        "image": (payload.image or "").strip(),
        "image_aspect": (payload.imageAspect or "16:9").strip(),
        "accent_color": payload.accentColor.strip() or "#E11D48",
        "badge": payload.badge.strip() or "CAMPUS EVENT",
        "status": "pending",
        "featured": False,
        "created_by": "telegram-webhook",
        "updated_at": now_iso,
    }
    sb = optional_supabase_client()
    if sb is not None:
        inserted = sb.table("events").insert(record).select("*").single().execute().data
        event_data = _row_to_event(inserted)
    else:
        conn = get_db()
        try:
            with conn:
                conn.execute(
                    """
                    INSERT INTO events (
                        id, campus_id, title, description, organizer, club_id, date, time,
                        location, redirect_url, image, image_aspect, accent_color, badge,
                        status, featured, created_by, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        record["id"], record["campus_id"], record["title"], record["description"],
                        record["organizer"], record["club_id"], record["date"], record["time"],
                        record["location"], record["redirect_url"], record["image"], record["image_aspect"],
                        record["accent_color"], record["badge"], record["status"], 0,
                        record["created_by"], record["updated_at"],
                    ),
                )
                row = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
            event_data = _row_to_event(row)
        finally:
            conn.close()

    record_audit(
        actor="telegram-webhook",
        action=f"Ingested event '{payload.title.strip()}' via webhook",
        category="events",
        resource_id=event_id,
    )
    return {"success": True, "data": event_data}
