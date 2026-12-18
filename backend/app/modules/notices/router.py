import json
import uuid
from datetime import datetime
from typing import Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.core.audit import record_audit
from app.core.config import get_settings
from app.core.local_db import get_db
from app.core.security import require_superadmin
from app.core.supabase import optional_supabase_client

router = APIRouter(prefix="/notices", tags=["notices"])


class ReformatRequest(BaseModel):
    rough_text: str = Field(min_length=1, max_length=5000)
    tone: Optional[str] = "Professional Campus Notice"


@router.post("/ai-reformat", dependencies=[Depends(require_superadmin)])
def ai_reformat_notice(payload: ReformatRequest):
    api_key = get_settings().groq_api_key
    if not api_key:
        raise HTTPException(status_code=503, detail="GROQ_API_KEY is not configured in backend environment.")

    system_prompt = (
        "You are an expert university administrative communications writer for Afterclass Amity. "
        "Take the user's rough or informal student announcement notes and reformat them into an authoritative, "
        "high-clarity, student-engaging circular. Respond ONLY with a valid JSON object matching this schema:\n"
        '{"title": "Clear headline (max 70 chars)", "category": "One of: Urgent Alert | Exam & Academics | Cultural Fest | Campus Facilities",'
        ' "badge": "One of: URGENT | OFFICIAL | FEST | UPDATE", "excerpt": "A clear 2-3 sentence announcement."}'
    )
    body = {
        "model": "qwen/qwen3.8-27b",
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": f"Tone: {payload.tone}\nNotes:\n{payload.rough_text.strip()}"},
        ],
        "response_format": {"type": "json_object"},
        "temperature": 0.2,
        "max_tokens": 500,
    }
    try:
        response = httpx.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json=body,
            timeout=20,
        )
        if response.status_code != 200:
            raise HTTPException(status_code=502, detail="Groq could not reformat this notice. Check the API key and model access.")
        parsed = json.loads(response.json()["choices"][0]["message"]["content"])
        return {
            "success": True,
            "reformatted": {
                "title": str(parsed.get("title", ""))[:70],
                "category": str(parsed.get("category", "Urgent Alert"))[:80],
                "badge": str(parsed.get("badge", "OFFICIAL"))[:30],
                "excerpt": str(parsed.get("excerpt", ""))[:2000],
            },
        }
    except (json.JSONDecodeError, KeyError, IndexError, TypeError) as exc:
        raise HTTPException(status_code=502, detail="Groq returned an invalid notice response.") from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Could not connect to Groq.") from exc


class NoticeCreate(BaseModel):
    title: str = Field(min_length=2, max_length=150)
    category: str = Field(default="Urgent Alert", min_length=2, max_length=80)
    badge: str = Field(default="NEW", min_length=1, max_length=30)
    excerpt: str = Field(min_length=2, max_length=2000)
    pinned: bool = False


@router.get("")
def list_notices(campus_id: str = "auk"):
    sb = optional_supabase_client()
    if sb is not None:
        rows = sb.table("notices").select("*").eq("campus_id", campus_id).order("created_at", desc=True).execute().data or []
        return {"success": True, "count": len(rows), "data": rows}

    conn = get_db()
    try:
        rows = [dict(row) for row in conn.execute("SELECT * FROM notices ORDER BY created_at DESC").fetchall()]
        return {"success": True, "count": len(rows), "data": rows}
    finally:
        conn.close()


@router.post("", status_code=201, dependencies=[Depends(require_superadmin)])
def create_notice(payload: NoticeCreate):
    notice_id = f"notice-{uuid.uuid4().hex[:8]}"
    now = datetime.now()
    notice = {
        "id": notice_id,
        "campus_id": "auk",
        "title": payload.title.strip(),
        "category": payload.category.strip(),
        "badge": payload.badge.strip().upper(),
        "date": now.strftime("%b %d, %Y"),
        "time": now.strftime("%I:%M %p"),
        "excerpt": payload.excerpt.strip(),
        "pinned": payload.pinned,
    }
    sb = optional_supabase_client()
    if sb is not None:
        inserted = sb.table("notices").insert(notice).select("*").single().execute().data
        record_audit(actor="superadmin", action=f"Published notice: {notice['title']}", category="Notices", resource_id=notice_id)
        return {"success": True, "message": "Notice published.", "notice": inserted}

    conn = get_db()
    try:
        with conn:
            conn.execute(
                "INSERT INTO notices (id, campus_id, title, category, badge, date, time, excerpt, pinned) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    notice["id"], notice["campus_id"], notice["title"], notice["category"],
                    notice["badge"], notice["date"], notice["time"], notice["excerpt"], int(notice["pinned"]),
                ),
            )
        record_audit(actor="superadmin", action=f"Published notice: {notice['title']}", category="Notices", resource_id=notice_id)
        return {"success": True, "message": "Notice published.", "notice": notice}
    finally:
        conn.close()


@router.delete("/{notice_id}", dependencies=[Depends(require_superadmin)])
def delete_notice(notice_id: str):
    sb = optional_supabase_client()
    if sb is not None:
        deleted = sb.table("notices").delete().eq("id", notice_id).select("id").execute().data
        if not deleted:
            raise HTTPException(status_code=404, detail="Notice not found.")
        record_audit(actor="superadmin", action=f"Deleted notice: {notice_id}", category="Notices", resource_id=notice_id)
        return {"success": True, "message": "Notice deleted."}

    conn = get_db()
    try:
        with conn:
            cursor = conn.execute("DELETE FROM notices WHERE id = ?", (notice_id,))
            if cursor.rowcount == 0:
                raise HTTPException(status_code=404, detail="Notice not found.")
        record_audit(actor="superadmin", action=f"Deleted notice: {notice_id}", category="Notices", resource_id=notice_id)
        return {"success": True, "message": "Notice deleted."}
    finally:
        conn.close()
