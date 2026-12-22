from datetime import datetime, timedelta, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from app.core.audit import record_audit
from app.core.security import require_superadmin, session_from_request
from app.core.storage_urls import resolve_rows_images
from app.core.supabase import SupabaseNotConfigured, get_supabase_client, optional_data
from app.modules.dhanda import repository, service
from app.modules.dhanda.dependencies import database
from app.modules.dhanda.schemas import AdminBusinessUpdate, AdminPromotionGrant, BusinessUpdate

router = APIRouter(tags=["dhanda businesses"])


def _build_business_updates(payload: BusinessUpdate) -> dict:
    updates: dict = {}
    if payload.businessName is not None:
        updates["business_name"] = payload.businessName.strip()
    if payload.founder is not None:
        updates["owner_name"] = payload.founder.strip()
    if payload.email is not None:
        updates["owner_email"] = payload.email.strip().lower()
    if payload.category is not None:
        updates["category"] = payload.category.strip()
    if payload.description is not None:
        updates["description"] = payload.description.strip()[:1500]
    if payload.tagline is not None:
        updates["tagline"] = payload.tagline.strip()[:240]
    if payload.instagram is not None:
        updates["instagram"] = payload.instagram.strip()[:100]
    if payload.website is not None:
        updates["website"] = payload.website.strip()[:500]
    if payload.phone is not None:
        updates["phone"] = payload.phone.strip()[:30]
    if payload.whatsapp is not None:
        digits = "".join(c for c in payload.whatsapp if c.isdigit())
        if digits:
            updates["whatsapp"] = digits
    if payload.priceRange is not None:
        updates["price_range"] = payload.priceRange.strip()[:60]
    for attr, col in (("imageUrl", "image_url"), ("logoUrl", "logo_url")):
        raw = getattr(payload, attr)
        if raw is not None:
            url = raw.strip()
            if url and not service.is_valid_image_url(url):
                raise HTTPException(status_code=400, detail=f"{attr} must be a valid uploaded image URL.")
            updates[col] = url or None
    return updates


@router.get("/dhanda/businesses")
def list_public_businesses(campus_id: str = Query(default="auk", max_length=20)) -> dict:
    try:
        db = get_supabase_client()
        rows = repository.list_businesses(db, campus_id=campus_id, include_paused=False)
        rows = resolve_rows_images(db, rows, ("image_url", "logo_url"))
        items = [service.to_public_business(r) for r in rows]
        return {"success": True, "count": len(items), "data": items}
    except SupabaseNotConfigured as exc:
        if service.configured_or_development_fixture():
            return {"success": True, "count": 0, "data": []}
        raise HTTPException(status_code=503, detail="Business database is not configured.") from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Could not load Dhanda businesses.") from exc


@router.patch("/dhanda/businesses")
def update_business(payload: BusinessUpdate, request: Request) -> dict:
    user = session_from_request(request)
    if not user or user.get("role") != "dhanda_vendor" or not user.get("businessId") or not user.get("id"):
        raise HTTPException(status_code=401, detail="Verified business sign-in required.")
    db = database("Business database is not configured.")
    updates = _build_business_updates(payload)
    if not updates:
        raise HTTPException(status_code=400, detail="No valid profile changes provided.")
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    try:
        business = repository.update_business(db, user["businessId"], user["id"], updates)
        if not business:
            raise HTTPException(status_code=500, detail="Business profile could not be updated.")
        if "image_url" in updates or "tagline" in updates:
            promo_updates = {"updated_at": updates["updated_at"]}
            if "image_url" in updates:
                promo_updates["image_url"] = updates["image_url"]
            if "tagline" in updates:
                promo_updates["tagline"] = updates["tagline"]
            db.table("dhanda_promotions").update(promo_updates).eq("business_id", business["id"]).in_("status", ["scheduled", "active"]).execute()
        resolved_biz = resolve_rows_images(db, [business], ("image_url", "logo_url"))[0]
        return {"success": True, "business": service.to_public_business(resolved_biz)}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Business profile update failed.") from exc


@router.get("/admin/dhanda/businesses", dependencies=[Depends(require_superadmin)])
def list_admin_businesses(campus_id: str = Query(default="auk", max_length=20)) -> dict:
    db = database("Business database is not configured.")
    try:
        rows = repository.list_businesses(db, campus_id=campus_id, include_paused=True)
        rows = resolve_rows_images(db, rows, ("image_url", "logo_url"))
        items = [service.to_public_business(r) for r in rows]
        return {"success": True, "count": len(items), "data": items}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Could not load Dhanda storefronts.") from exc


@router.patch("/admin/dhanda/businesses/{business_id}")
def admin_update_dhanda_business(
    business_id: str,
    payload: AdminBusinessUpdate,
    admin: dict = Depends(require_superadmin),
) -> dict:
    db = database("Business database is not configured.")
    updates = _build_business_updates(payload)
    if payload.status is not None:
        updates["status"] = payload.status
    if not updates:
        raise HTTPException(status_code=400, detail="No valid business updates provided.")
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    try:
        updated = repository.admin_update_business(db, business_id, updates)
        if not updated:
            raise HTTPException(status_code=404, detail="Dhanda business not found.")
        if payload.status is not None:
            try:
                db.table("portal_accounts").update({"status": payload.status, "updated_at": updates["updated_at"]}).eq("business_id", business_id).execute()
            except Exception:
                pass
        actor = admin.get("username") or "superadmin"
        record_audit(
            actor=actor,
            action=f"Updated Dhanda store '{updated['business_name']}'" + (f" (status={payload.status})" if payload.status else ""),
            category="Dhanda",
            resource_id=business_id,
        )
        resolved_updated = resolve_rows_images(db, [updated], ("image_url", "logo_url"))[0]
        return {"success": True, "business": service.to_public_business(resolved_updated)}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Could not update Dhanda business.") from exc


@router.post("/admin/dhanda/promotions", status_code=status.HTTP_201_CREATED)
def admin_grant_promotion(
    payload: AdminPromotionGrant,
    admin: dict = Depends(require_superadmin),
) -> dict:
    db = database("Promotion database is not configured.")
    business = optional_data(db.table("dhanda_businesses").select("*").eq("id", payload.businessId).maybe_single().execute())
    if not business:
        raise HTTPException(status_code=404, detail="Dhanda business not found.")
    if payload.tier == "Category Spotlight" and (payload.category or "") not in service.VALID_CATEGORIES:
        raise HTTPException(status_code=400, detail="Choose a valid category for Category Spotlight.")
    image_url = payload.imageUrl.strip() if payload.imageUrl else business.get("image_url")
    if image_url and not service.is_valid_image_url(image_url):
        raise HTTPException(status_code=400, detail="Promotion image must be a valid uploaded image URL.")
    now = datetime.now(timezone.utc)
    promo_id = str(uuid4())
    row = {
        "id": promo_id,
        "campus_id": business["campus_id"],
        "business_id": business["id"],
        "tier": payload.tier,
        "category": (payload.category or "").strip() or None,
        "status": "active",
        "amount_paise": 0,
        "business_name": business["business_name"],
        "owner_name": business["owner_name"],
        "whatsapp": business["whatsapp"],
        "tagline": (payload.tagline or business.get("tagline") or "")[:240] or None,
        "image_url": image_url,
        "discount_code": (payload.discountCode or "AFTERCLASS").strip()[:40],
        "is_launch_bonus": False,
        "starts_at": now.isoformat(),
        "ends_at": (now + timedelta(days=payload.days)).isoformat(),
        "updated_at": now.isoformat(),
    }
    created = db.table("dhanda_promotions").insert(row).select("*").single().execute().data
    created = resolve_rows_images(db, [created], ("image_url",))[0]
    record_audit(
        actor=admin.get("username") or "superadmin",
        action=f"Granted {payload.tier} promotion to '{business['business_name']}' for {payload.days} days",
        category="Dhanda",
        resource_id=promo_id,
    )
    return {"success": True, "banner": service.to_banner(created)}
