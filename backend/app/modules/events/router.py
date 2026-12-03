from __future__ import annotations

import os
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel, Field

from app.core.audit import record_audit
from app.core.local_db import get_db
from app.core.security import require_session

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
    accentColor: str = Field("#E11D48", max_length=20)
    badge: str = Field("CAMPUS EVENT", max_length=40)


class EventUpdateRequest(BaseModel):
    title: Optional[str] = Field(None, min_length=2, max_length=160)
    description: Optional[str] = Field(None, max_length=2000)
    organizer: Optional[str] = Field(None, min_length=2, max_length=120)
    date: Optional[str] = Field(None, min_length=2, max_length=80)
    time: Optional[str] = Field(None, min_length=2, max_length=80)
    location: Optional[str] = Field(None, min_length=2, max_length=160)
    redirectUrl: Optional[str] = Field(None, max_length=500)
    image: Optional[str] = Field(None, max_length=1000)
    accentColor: Optional[str] = Field(None, max_length=20)
    badge: Optional[str] = Field(None, max_length=40)


def _row_to_event(row) -> dict:
    keys = row.keys()
    return {
        "id": row["id"],
        "title": row["title"],
        "description": row["description"],
        "organizer": row["organizer"],
        "clubId": row["club_id"],
        "date": row["date"],
        "time": row["time"],
        "location": row["location"],
        "redirectUrl": row["redirect_url"],
        "image": row["image"],
        "accentColor": row["accent_color"],
        "badge": row["badge"],
        "status": row["status"] if "status" in keys else "approved",
        "createdBy": row["created_by"],
        "createdAt": row["created_at"],
    }


def _require_event_publisher(session: dict) -> dict:
    if session.get("role") not in {"superadmin", "club_lead"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Club Leaders and Super Admins can manage events.",
        )
    return session


@router.get("")
def list_events(include_pending: bool = False) -> dict:
    conn = get_db()
    if include_pending:
        rows = conn.execute("SELECT * FROM events ORDER BY created_at DESC").fetchall()
    else:
        rows = conn.execute("SELECT * FROM events WHERE status = 'approved' ORDER BY created_at DESC").fetchall()
    conn.close()
    items = [_row_to_event(r) for r in rows]
    return {"success": True, "count": len(items), "data": items}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_event(
    payload: EventCreateRequest,
    session: dict = Depends(require_session),
) -> dict:
    _require_event_publisher(session)
    event_id = f"evt-{uuid.uuid4().hex[:10]}"
    role = session.get("role", "")
    club_id = session.get("clubId") if role == "club_lead" else (payload.clubId or "")
    actor = session.get("username") or role
    event_status = "approved" if role == "superadmin" else "pending"
    conn = get_db()
    with conn:
        conn.execute(
            """
            INSERT INTO events (
                id, title, description, organizer, club_id, date, time,
                location, redirect_url, image, accent_color, badge, status, created_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                event_id,
                payload.title.strip(),
                payload.description.strip(),
                payload.organizer.strip(),
                club_id,
                payload.date.strip(),
                payload.time.strip(),
                payload.location.strip(),
                (payload.redirectUrl or "").strip(),
                (payload.image or "").strip(),
                payload.accentColor.strip() or "#E11D48",
                payload.badge.strip() or "CAMPUS EVENT",
                event_status,
                actor,
            ),
        )
        row = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
    conn.close()
    record_audit(
        actor=actor,
        action=f"Published event '{payload.title.strip()}'",
        category="events",
        resource_id=event_id,
    )
    return {"success": True, "data": _row_to_event(row)}


@router.patch("/{event_id}")
def update_event(
    event_id: str,
    payload: EventUpdateRequest,
    session: dict = Depends(require_session),
) -> dict:
    _require_event_publisher(session)
    conn = get_db()
    existing = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
    if not existing:
        conn.close()
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
    if session.get("role") == "club_lead" and existing["club_id"] and existing["club_id"] != session.get("clubId"):
        conn.close()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Club Leaders can only edit their own club's events.",
        )

    updates = {
        "title": payload.title.strip() if payload.title is not None else existing["title"],
        "description": payload.description.strip() if payload.description is not None else existing["description"],
        "organizer": payload.organizer.strip() if payload.organizer is not None else existing["organizer"],
        "date": payload.date.strip() if payload.date is not None else existing["date"],
        "time": payload.time.strip() if payload.time is not None else existing["time"],
        "location": payload.location.strip() if payload.location is not None else existing["location"],
        "redirect_url": payload.redirectUrl.strip() if payload.redirectUrl is not None else existing["redirect_url"],
        "image": payload.image.strip() if payload.image is not None else existing["image"],
        "accent_color": payload.accentColor.strip() if payload.accentColor is not None else existing["accent_color"],
        "badge": payload.badge.strip() if payload.badge is not None else existing["badge"],
    }
    with conn:
        conn.execute(
            """
            UPDATE events
            SET title = ?, description = ?, organizer = ?, date = ?, time = ?,
                location = ?, redirect_url = ?, image = ?, accent_color = ?, badge = ?
            WHERE id = ?
            """,
            (
                updates["title"],
                updates["description"],
                updates["organizer"],
                updates["date"],
                updates["time"],
                updates["location"],
                updates["redirect_url"],
                updates["image"],
                updates["accent_color"],
                updates["badge"],
                event_id,
            ),
        )
        row = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
    conn.close()
    record_audit(
        actor=session.get("username") or session.get("role", ""),
        action=f"Updated event '{updates['title']}'",
        category="events",
        resource_id=event_id,
    )
    return {"success": True, "data": _row_to_event(row)}


@router.post("/{event_id}/approve")
def approve_event(
    event_id: str,
    session: dict = Depends(require_session),
) -> dict:
    if session.get("role") != "superadmin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Super Admins can approve events.",
        )
    conn = get_db()
    existing = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
    if not existing:
        conn.close()
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
    with conn:
        conn.execute("UPDATE events SET status = 'approved' WHERE id = ?", (event_id,))
        row = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
    conn.close()
    record_audit(
        actor=session.get("username") or "superadmin",
        action=f"Approved event '{existing['title']}'",
        category="events",
        resource_id=event_id,
    )
    return {"success": True, "data": _row_to_event(row)}


@router.delete("/{event_id}")
def delete_event(
    event_id: str,
    session: dict = Depends(require_session),
) -> dict:
    _require_event_publisher(session)
    conn = get_db()
    existing = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
    if not existing:
        conn.close()
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
    if session.get("role") == "club_lead" and existing["club_id"] and existing["club_id"] != session.get("clubId"):
        conn.close()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Club Leaders can only delete their own club's events.",
        )
    with conn:
        conn.execute("DELETE FROM events WHERE id = ?", (event_id,))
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
    x_webhook_token: Optional[str] = Header(None, alias="X-Webhook-Token"),
) -> dict:
    expected = os.getenv("EVENTS_WEBHOOK_SECRET", "afterclass-events-webhook-secret")
    if not x_webhook_token or x_webhook_token != expected:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid webhook token.")
    event_id = f"evt-{uuid.uuid4().hex[:10]}"
    conn = get_db()
    with conn:
        conn.execute(
            """
            INSERT INTO events (
                id, title, description, organizer, club_id, date, time,
                location, redirect_url, image, accent_color, badge, created_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                event_id,
                payload.title.strip(),
                payload.description.strip(),
                payload.organizer.strip(),
                payload.clubId or "",
                payload.date.strip(),
                payload.time.strip(),
                payload.location.strip(),
                (payload.redirectUrl or "").strip(),
                (payload.image or "").strip(),
                payload.accentColor.strip() or "#E11D48",
                payload.badge.strip() or "CAMPUS EVENT",
                "telegram-webhook",
            ),
        )
        row = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
    conn.close()
    record_audit(
        actor="telegram-webhook",
        action=f"Ingested event '{payload.title.strip()}' via webhook",
        category="events",
        resource_id=event_id,
    )
    return {"success": True, "data": _row_to_event(row)}