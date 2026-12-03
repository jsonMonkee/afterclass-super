from __future__ import annotations

import os
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status

from app.core.audit import record_audit
from app.core.config import get_settings
from app.core.rate_limit import client_ip, webhook_limiter
from app.core.security import require_superadmin
from app.modules.admin_accounts import service
from app.modules.admin_accounts.schemas import (
    AccountStatusRequest,
    OnboardingWebhookPayload,
    PasswordResetRequest,
    ProvisionAccountRequest,
)
from fastapi import Request

router = APIRouter(tags=["admin accounts & onboarding"])


@router.post("/onboarding/webhook", status_code=status.HTTP_201_CREATED)
def ingest_onboarding_webhook(
    payload: OnboardingWebhookPayload,
    request: Request,
    x_webhook_token: Optional[str] = Header(default=None, alias="X-Webhook-Token"),
) -> dict:
    webhook_limiter.check(f"onboarding:{client_ip(request)}")
    expected = os.getenv("ONBOARDING_WEBHOOK_SECRET") or get_settings().onboarding_webhook_secret
    if not x_webhook_token or x_webhook_token != expected:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid webhook token.")
    application = service.ingest_application(payload)
    record_audit(
        actor="google-form-webhook",
        action=f"Received {payload.applicantType} onboarding application for '{payload.clubOrBusinessName.strip()}'",
        category="Onboarding",
        resource_id=application["id"],
    )
    return {"success": True, "data": application}


@router.get("/admin/onboarding")
def list_onboarding_applications(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    _admin: dict = Depends(require_superadmin),
) -> dict:
    rows = service.list_applications(status_filter)
    return {"success": True, "count": len(rows), "data": rows}


@router.post("/admin/onboarding/{application_id}/reject")
def reject_onboarding_application(
    application_id: str,
    admin: dict = Depends(require_superadmin),
) -> dict:
    actor = admin.get("username") or "superadmin"
    updated = service.mark_application_status(application_id, "rejected", actor)
    if not updated:
        raise HTTPException(status_code=404, detail="Application not found.")
    record_audit(actor=actor, action=f"Rejected onboarding application {application_id}", category="Onboarding", resource_id=application_id)
    return {"success": True, "data": updated}


@router.get("/admin/accounts")
def get_admin_accounts(
    role: Optional[str] = Query(default=None),
    _admin: dict = Depends(require_superadmin),
) -> dict:
    rows = service.list_accounts(role)
    return {"success": True, "count": len(rows), "data": rows}


@router.post("/admin/accounts", status_code=status.HTTP_201_CREATED)
def create_admin_account(
    payload: ProvisionAccountRequest,
    admin: dict = Depends(require_superadmin),
) -> dict:
    actor = admin.get("username") or "superadmin"
    result = service.provision_account(payload, actor)
    record_audit(
        actor=actor,
        action=f"Provisioned {payload.role} account '{payload.username.strip().lower()}'",
        category="Accounts",
        resource_id=result["account"]["id"],
    )
    return {
        "success": True,
        "account": result["account"],
        "temporaryPassword": result["temporaryPassword"],
    }


@router.patch("/admin/accounts/{account_id}/status")
def set_account_status(
    account_id: str,
    payload: AccountStatusRequest,
    admin: dict = Depends(require_superadmin),
) -> dict:
    updated = service.update_account_status(account_id, payload.status)
    if not updated:
        raise HTTPException(status_code=404, detail="Account not found.")
    actor = admin.get("username") or "superadmin"
    record_audit(
        actor=actor,
        action=f"Set account '{updated['username']}' status to {payload.status}",
        category="Accounts",
        resource_id=account_id,
    )
    return {"success": True, "account": updated}


@router.post("/admin/accounts/{account_id}/reset-password")
def reset_account_password(
    account_id: str,
    payload: PasswordResetRequest,
    admin: dict = Depends(require_superadmin),
) -> dict:
    temp_password = service.reset_account_password(account_id, payload.password)
    if not temp_password:
        raise HTTPException(status_code=404, detail="Account not found.")
    actor = admin.get("username") or "superadmin"
    record_audit(
        actor=actor,
        action=f"Reset password for account {account_id}",
        category="Accounts",
        resource_id=account_id,
    )
    return {"success": True, "temporaryPassword": temp_password}
