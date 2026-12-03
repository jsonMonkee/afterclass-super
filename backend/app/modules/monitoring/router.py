from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field

from app.core.security import require_session, require_superadmin
from app.modules.monitoring import service

router = APIRouter(tags=["monitoring & pilot feedback"])


class FeedbackCreate(BaseModel):
    category: Literal["bug", "ux", "feature", "access"] = "bug"
    message: str = Field(min_length=4, max_length=2000)
    pageUrl: Optional[str] = Field(default=None, max_length=500)


class FeedbackStatusUpdate(BaseModel):
    status: Literal["open", "acknowledged", "resolved"]


@router.get("/admin/monitoring/overview", dependencies=[Depends(require_superadmin)])
def get_monitoring_overview() -> dict:
    return {"success": True, **service.monitoring_overview()}


@router.get("/admin/monitoring/logs", dependencies=[Depends(require_superadmin)])
def get_monitoring_logs(
    kind: Literal["activity", "errors"] = "activity",
    limit: int = Query(default=50, ge=1, le=200),
    role: Optional[str] = Query(default=None, max_length=40),
    club_id: Optional[str] = Query(default=None, max_length=80),
) -> dict:
    logs = service.list_logs(kind=kind, limit=limit, role=role, club_id=club_id)
    return {"success": True, "kind": kind, "count": len(logs), "logs": logs}


@router.post("/feedback", status_code=status.HTTP_201_CREATED)
def submit_pilot_feedback(
    payload: FeedbackCreate,
    user: dict = Depends(require_session),
) -> dict:
    created = service.create_feedback(
        user=user,
        category=payload.category,
        message=payload.message,
        page_url=payload.pageUrl,
    )
    return {"success": True, "data": created}


@router.get("/admin/feedback", dependencies=[Depends(require_superadmin)])
def get_pilot_feedback(status_filter: Optional[str] = Query(default=None, alias="status")) -> dict:
    items = service.list_feedback(status_filter)
    return {"success": True, "count": len(items), "data": items}


@router.patch("/admin/feedback/{feedback_id}", dependencies=[Depends(require_superadmin)])
def set_feedback_status(feedback_id: str, payload: FeedbackStatusUpdate) -> dict:
    updated = service.update_feedback_status(feedback_id, payload.status)
    if not updated:
        raise HTTPException(status_code=404, detail="Feedback item not found.")
    return {"success": True, "data": updated}
