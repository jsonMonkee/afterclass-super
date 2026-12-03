from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel
from typing import Optional

from app.core.audit import record_audit
from app.core.config import get_settings
from app.core.local_db import get_db
from app.core.security import require_superadmin
from app.modules.socials.schemas import InstagramPublishRequest, SocialBroadcastRequest
from app.modules.socials.service import capabilities, platform_configuration, publish_broadcast, publish_instagram, publication_history

router = APIRouter(prefix="/socials", tags=["socials"])

class SocialStatsUpdate(BaseModel):
    platform: str
    handle: str
    followers: str
    engagement: Optional[str] = "0.0%"

@router.get("/metrics")
def get_social_metrics():
    conn = get_db()
    cursor = conn.execute("SELECT * FROM socials")
    rows = cursor.fetchall()
    conn.close()

    socials_dict = {}
    for r in rows:
        socials_dict[r["platform"]] = {
            "handle": r["handle"],
            "followers": r["followers"],
            "engagement": r["engagement"],
            "status": r["status"]
        }

    return {
        "success": True,
        "metaAppConfigured": platform_configuration(get_settings())["instagram"]["configured"],
        "socials": socials_dict
    }

@router.get("/capabilities")
def get_social_capabilities():
    return capabilities()


@router.post("/publish", dependencies=[Depends(require_superadmin)])
def publish_social_broadcast(data: SocialBroadcastRequest):
    try:
        return publish_broadcast(data)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/instagram/publish", dependencies=[Depends(require_superadmin)])
def publish_instagram_image(data: InstagramPublishRequest):
    try:
        return publish_instagram(data)
    except Exception as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/publications", dependencies=[Depends(require_superadmin)])
def get_social_publications(limit: int = Query(default=30, ge=1, le=100)):
    return publication_history(limit)


@router.post("/update", dependencies=[Depends(require_superadmin)])
def update_social_metric(data: SocialStatsUpdate):
    if data.platform.lower() not in {"instagram", "threads", "twitter", "linkedin", "reddit"}:
        raise HTTPException(status_code=422, detail="Unknown social platform.")
    platform = data.platform.lower()
    conn = get_db()
    try:
        with conn:
            cursor = conn.execute("""
                UPDATE socials
                SET handle = ?, followers = ?, engagement = ?, status = 'manual', updated_at = CURRENT_TIMESTAMP
                WHERE platform = ?
            """, (data.handle, data.followers, data.engagement, platform))
            if cursor.rowcount == 0:
                raise HTTPException(status_code=404, detail="Social metric record not found.")
        record_audit(actor="superadmin", action=f"Updated manual {platform} metrics", category="Social Hub", resource_id=platform)
    finally:
        conn.close()

    return {
        "success": True,
        "message": f"Saved manual {platform} metrics.",
        "updated": {
            "platform": platform,
            "handle": data.handle,
            "followers": data.followers,
            "engagement": data.engagement
        }
    }

@router.get("/posts")
def get_instagram_posts():
    conn = get_db()
    rows = conn.execute(
        "SELECT id, content AS caption, media_url, permalink, created_at AS date_posted, "
        "0 AS views, 0 AS likes, 0 AS comments, 0 AS shares "
        "FROM social_publications WHERE platform = 'instagram' ORDER BY created_at DESC"
    ).fetchall()
    
    conn.close()
    
    posts = [dict(r) for r in rows]
    return {
        "success": True,
        "posts": posts
    }

@router.post("/posts/sync")
def sync_instagram_posts():
    raise HTTPException(
        status_code=503,
        detail="Live Instagram analytics sync is not configured. Publishing and saved history remain available.",
    )
