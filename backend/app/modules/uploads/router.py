import base64
import binascii
import hashlib
import logging
import time
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Request

from app.core.config import get_settings
from app.core.security import session_from_request
from app.core.storage_urls import resolve_single_url
from app.core.supabase import SupabaseNotConfigured, get_supabase_client, optional_data
from app.modules.uploads.schemas import DirectUploadRequest, UploadSignRequest

logger = logging.getLogger("afterclass.uploads")
router = APIRouter(prefix="/uploads", tags=["uploads"])
MIME_EXTENSIONS = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}


def _authorize_upload(scope: str, file_type: str, request: Request):
    settings = get_settings()
    is_dev = settings.app_env.lower() != "production" or settings.afterclass_enable_demo_accounts

    user = session_from_request(request)
    if not user:
        raise HTTPException(status_code=401, detail="Sign in before uploading an image.")

    extension = MIME_EXTENSIONS.get(file_type)
    if not extension:
        raise HTTPException(status_code=400, detail="Choose a JPG, PNG, or WebP image no larger than 10 MB.")

    folder = "uploads"
    db = None
    if scope in {"social", "event"} and user.get("role") == "superadmin":
        folder = "socials" if scope == "social" else "events"
        try:
            db = get_supabase_client()
        except SupabaseNotConfigured:
            db = None
    elif scope == "dhanda" and user.get("role") == "superadmin":
        biz_id = str(request.headers.get("x-business-id") or "admin").strip()
        folder = f"dhanda/{biz_id}"
        try:
            db = get_supabase_client()
        except SupabaseNotConfigured:
            db = None
    elif scope == "event" and user.get("role") == "club_lead" and user.get("clubId"):
        folder = f"events/{user['clubId']}"
        try:
            db = get_supabase_client()
        except SupabaseNotConfigured:
            db = None
    else:
        try:
            db = get_supabase_client()
            if scope == "dhanda" and user.get("role") == "dhanda_vendor" and user.get("businessId") and user.get("id"):
                business = optional_data(
                    db.table("dhanda_businesses")
                    .select("id")
                    .eq("id", user["businessId"])
                    .eq("auth_user_id", user["id"])
                    .not_.is_("email_verified_at", "null")
                    .maybe_single()
                    .execute()
                )
                if not business:
                    raise HTTPException(status_code=403, detail="Verified Dhanda business account required.")
                folder = f"dhanda/{business['id']}"
            elif scope == "club" and user.get("role") in {"club_lead", "superadmin"}:
                club_id = str(request.headers.get("x-club-id") or "") if user["role"] == "superadmin" else str(user.get("clubId") or "")
                if not club_id:
                    raise HTTPException(status_code=400, detail="Club profile is missing from this session.")
                club = optional_data(db.table("clubs").select("id").eq("id", club_id).eq("campus_id", "auk").maybe_single().execute())
                if not club:
                    raise HTTPException(status_code=404, detail="Club profile not found.")
                folder = f"clubs/{club['id']}"
            else:
                raise HTTPException(status_code=403, detail="You do not have permission to upload for this section.")
        except SupabaseNotConfigured as exc:
            if not is_dev and not settings.cloudinary_cloud_name:
                raise HTTPException(status_code=503, detail="Image storage is not configured.") from exc
            db = None
        except HTTPException:
            raise
        except Exception as exc:
            if not is_dev:
                raise HTTPException(status_code=502, detail="Database permission check failed.") from exc
            db = None

    return settings, is_dev, extension, folder, db


@router.post("/sign")
def sign_upload(payload: UploadSignRequest, request: Request) -> dict:
    settings, is_dev, extension, folder, db = _authorize_upload(payload.scope, payload.fileType, request)

    # 1. Cloudinary Direct CDN Upload (Zero server load, generous 25 GB free storage)
    if settings.cloudinary_cloud_name:
        res_payload = {
            "success": True,
            "provider": "cloudinary",
            "cloudName": settings.cloudinary_cloud_name,
            "uploadPreset": settings.cloudinary_upload_preset,
            "folder": folder,
        }
        if settings.cloudinary_api_key and settings.cloudinary_api_secret:
            timestamp = int(time.time())
            to_sign = f"folder={folder}&timestamp={timestamp}{settings.cloudinary_api_secret}"
            signature = hashlib.sha1(to_sign.encode("utf-8")).hexdigest()
            res_payload.update({
                "apiKey": settings.cloudinary_api_key,
                "timestamp": timestamp,
                "signature": signature,
            })
        return res_payload

    # 2. Supabase Storage Signed Upload
    bucket = settings.supabase_storage_bucket
    path = f"{folder}/{uuid4()}.{extension}"
    if db is not None:
        try:
            storage = db.storage.from_(bucket)
            signed = storage.create_signed_upload_url(path)
            token = signed.get("token")
            if not token:
                raise RuntimeError("Signed upload response did not contain a token.")
            public_url = storage.get_public_url(path).rstrip("?")
            pub_key = settings.supabase_publishable_key or settings.supabase_anon_key
            return {
                "success": True,
                "provider": "supabase",
                "bucket": bucket,
                "path": path,
                "token": token,
                "signedUrl": signed.get("signedUrl") or signed.get("signed_url"),
                "publicUrl": public_url,
                "supabaseUrl": settings.supabase_url.rstrip("/") if settings.supabase_url else None,
                "supabaseKey": pub_key,
            }
        except Exception as exc:
            if not is_dev:
                raise HTTPException(status_code=502, detail="Could not prepare a secure upload. Check that the image bucket exists.") from exc
            logger.warning("Supabase storage signing failed in dev; falling back to mock upload: %s", exc)

    # 3. Development / Demo Fallback Mock URL
    if is_dev:
        return {
            "success": True,
            "provider": "mock",
            "publicUrl": "https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=800&auto=format&fit=crop",
        }

    raise HTTPException(status_code=503, detail="Image storage is not configured.")


@router.post("/direct")
def direct_upload(payload: DirectUploadRequest, request: Request) -> dict:
    settings, is_dev, extension, folder, db = _authorize_upload(payload.scope, payload.fileType, request)
    raw_b64 = payload.contentBase64.split(",", 1)[-1].strip()
    try:
        file_bytes = base64.b64decode(raw_b64, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise HTTPException(status_code=400, detail="Invalid base64 image payload.") from exc
    if not file_bytes or len(file_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image must be smaller than 10 MB.")

    if db is None:
        if is_dev:
            return {
                "success": True,
                "provider": "mock",
                "publicUrl": "https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=800&auto=format&fit=crop",
            }
        raise HTTPException(status_code=503, detail="Image storage is not configured.")

    bucket = settings.supabase_storage_bucket
    path = f"{folder}/{uuid4()}.{extension}"
    try:
        storage = db.storage.from_(bucket)
        storage.upload(path, file_bytes, {"content-type": payload.fileType, "upsert": "false"})
        public_url = storage.get_public_url(path).rstrip("?")
        resolved_url = resolve_single_url(db, public_url) or public_url
        return {
            "success": True,
            "provider": "supabase",
            "bucket": bucket,
            "path": path,
            "publicUrl": resolved_url,
            "storagePath": public_url,
        }
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Could not upload image to Supabase Storage.") from exc
