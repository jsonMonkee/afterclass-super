import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import AnyHttpUrl, BaseModel, Field, field_validator

from app.core.audit import record_audit
from app.core.local_db import get_db
from app.core.security import require_superadmin

router = APIRouter(prefix="/forms", tags=["forms"])


class FormCreate(BaseModel):
    title: str = Field(min_length=2, max_length=150)
    category: str = Field(default="Recruitment", min_length=2, max_length=80)
    google_form_url: AnyHttpUrl

    @field_validator("google_form_url", mode="before")
    @classmethod
    def normalize_url(cls, value):
        if isinstance(value, str) and not value.startswith(("http://", "https://")):
            return f"https://{value.strip()}"
        return value


@router.get("")
def list_forms():
    conn = get_db()
    try:
        rows = [dict(row) for row in conn.execute("SELECT * FROM forms ORDER BY created_at DESC").fetchall()]
        return {"success": True, "count": len(rows), "data": rows}
    finally:
        conn.close()


@router.post("", status_code=201, dependencies=[Depends(require_superadmin)])
def create_form(payload: FormCreate):
    form_id = f"form-{uuid.uuid4().hex[:8]}"
    conn = get_db()
    try:
        with conn:
            conn.execute(
                "INSERT INTO forms (id, title, category, google_form_url, responses_count, status) VALUES (?, ?, ?, ?, 0, 'Active')",
                (form_id, payload.title.strip(), payload.category.strip(), str(payload.google_form_url)),
            )
        record_audit(actor="superadmin", action=f"Linked Google Form: {payload.title.strip()}", category="Forms", resource_id=form_id)
        return {
            "success": True,
            "message": "Google Form linked.",
            "form": {
                "id": form_id, "title": payload.title.strip(), "category": payload.category.strip(),
                "google_form_url": str(payload.google_form_url), "responses_count": 0, "status": "Active",
            },
        }
    finally:
        conn.close()


@router.delete("/{form_id}", dependencies=[Depends(require_superadmin)])
def delete_form(form_id: str):
    conn = get_db()
    try:
        with conn:
            cursor = conn.execute("DELETE FROM forms WHERE id = ?", (form_id,))
            if cursor.rowcount == 0:
                raise HTTPException(status_code=404, detail="Form not found.")
        record_audit(actor="superadmin", action=f"Deleted Google Form: {form_id}", category="Forms", resource_id=form_id)
        return {"success": True, "message": "Form deleted."}
    finally:
        conn.close()
