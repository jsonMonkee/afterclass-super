import json
from datetime import datetime, timedelta, timezone

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

from app.core.audit import record_audit
from app.core.security import require_superadmin
from app.core.supabase import SupabaseNotConfigured, get_supabase_client
from app.integrations.razorpay import (
    _authorization,
    fetch_order_payments,
    fetch_payment,
    is_configured,
    refund_payment,
    verify_webhook_signature,
)

router = APIRouter(prefix="/payments", tags=["payments"])


@router.get("/orders", dependencies=[Depends(require_superadmin)])
def get_razorpay_orders():
    if not is_configured():
        return {"success": True, "configured": False, "message": "Razorpay credentials are not configured.", "orders": []}
    try:
        response = httpx.get("https://api.razorpay.com/v1/orders?count=20", auth=_authorization(), timeout=20)
        response.raise_for_status()
        orders = []
        for order in response.json().get("items", []):
            payments = fetch_order_payments(order["id"])
            payment = next((item for item in payments if item.get("status") == "captured"), payments[0] if payments else {})
            refunded = sum(item.get("amount_refunded", 0) for item in payments)
            paid_amount = sum(item.get("amount", 0) for item in payments if item.get("status") == "captured")
            status = "refunded" if paid_amount and refunded >= paid_amount else "partially_refunded" if refunded else payment.get("status") or order.get("status")
            orders.append({
                "id": order.get("id"), "orderId": order.get("id"),
                "paymentId": payment.get("id"), "amount": round(order.get("amount", 0) / 100, 2),
                "amountRefunded": round(refunded / 100, 2), "status": status,
                "title": order.get("notes", {}).get("description") or "Razorpay order",
                "user": payment.get("name") or order.get("notes", {}).get("name") or "Name not provided",
                "email": payment.get("email") or order.get("notes", {}).get("email") or "Email not provided",
                "method": payment.get("method") or "Not available",
                "date": datetime.fromtimestamp(order.get("created_at", 0)).strftime("%b %d, %Y") if order.get("created_at") else "Recent",
            })
        return {"success": True, "configured": True, "orders": orders}
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Could not read orders from Razorpay.") from exc


class RefundRequest(BaseModel):
    amount: int | None = Field(default=None, gt=0, description="Amount in paise; omit to refund the full remaining amount.")
    reason: str = Field(default="Admin requested refund", min_length=2, max_length=500)


@router.post("/refund/{payment_or_order_id}", dependencies=[Depends(require_superadmin)])
def process_razorpay_refund(payment_or_order_id: str, payload: RefundRequest):
    if not is_configured():
        raise HTTPException(status_code=503, detail="Razorpay is not configured.")
    if payment_or_order_id.startswith(("order_test_", "pay_test_")):
        raise HTTPException(status_code=400, detail="Demo transactions cannot be refunded through Razorpay.")
    try:
        payments = fetch_order_payments(payment_or_order_id) if payment_or_order_id.startswith("order_") else [fetch_payment(payment_or_order_id)]
        eligible = [item for item in payments if item.get("status") == "captured" and item.get("amount", 0) > item.get("amount_refunded", 0)]
        if not eligible:
            raise HTTPException(status_code=409, detail="No captured payment is eligible for a refund.")
        total_remaining = sum(item["amount"] - item.get("amount_refunded", 0) for item in eligible)
        if payload.amount is not None and payload.amount > total_remaining:
            raise HTTPException(status_code=400, detail="Refund amount exceeds the total remaining refundable amount.")
        remaining_request = payload.amount
        results = []
        for payment in eligible:
            remaining = payment["amount"] - payment.get("amount_refunded", 0)
            amount = remaining if remaining_request is None else min(remaining, remaining_request)
            results.append(refund_payment(payment_id=payment["id"], amount=amount, reason=payload.reason))
            if remaining_request is not None:
                remaining_request -= amount
                if remaining_request <= 0:
                    break
        record_audit(actor="superadmin", action=f"Razorpay refund created for {payment_or_order_id}", category="Payments", resource_id=payment_or_order_id)
        return {"success": True, "refunds": results}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Razorpay could not process the refund.") from exc
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Razorpay could not process the refund.") from exc


@router.post("/webhook")
async def razorpay_webhook(request: Request) -> dict:
    raw_body = await request.body()
    signature = request.headers.get("x-razorpay-signature")
    event_id = request.headers.get("x-razorpay-event-id")
    if not verify_webhook_signature(raw_body, signature):
        raise HTTPException(status_code=400, detail="Invalid webhook signature.")
    try:
        db = get_supabase_client()
    except SupabaseNotConfigured as exc:
        raise HTTPException(status_code=503, detail="Payment database is not configured.") from exc
    if not event_id:
        raise HTTPException(status_code=400, detail="Missing Razorpay event id.")
    try:
        event = json.loads(raw_body)
        event_type = str(event.get("event") or "")
        payment = event.get("payload", {}).get("payment", {}).get("entity") or {}
        order = event.get("payload", {}).get("order", {}).get("entity") or {}
        order_id = payment.get("order_id") or order.get("id")
        payment_id = payment.get("id")
        if event_type in {"order.paid", "payment.captured"} and order_id and payment.get("status") == "captured":
            now = datetime.now(timezone.utc)
            result = db.table("dhanda_promotions").update({
                "status": "active", "razorpay_payment_id": payment_id,
                "starts_at": now.isoformat(), "ends_at": (now + timedelta(days=7)).isoformat(),
                "updated_at": now.isoformat(),
            }).eq("razorpay_order_id", order_id).eq("amount_paise", payment.get("amount")).eq("status", "pending_payment").execute()
            if getattr(result, "error", None):
                raise HTTPException(status_code=500, detail="Could not process payment event.")
        db.table("dhanda_payment_events").upsert({
            "event_id": event_id, "event_type": event_type or "unknown",
            "razorpay_order_id": order_id, "razorpay_payment_id": payment_id,
            "payload": event,
        }, on_conflict="event_id", ignore_duplicates=True).execute()
        return {"success": True, "received": True}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid payment webhook payload.") from exc
