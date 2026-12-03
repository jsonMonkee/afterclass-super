from uuid import uuid4

from app.core.config import Settings, get_settings
from app.core.local_db import get_db
from app.modules.socials import providers
from app.modules.socials.providers import ProviderError, PublishResult
from app.modules.socials.schemas import InstagramPublishRequest, SocialBroadcastRequest

PLATFORM_LABELS = {
    "twitter": "X / Twitter",
    "threads": "Threads",
    "linkedin": "LinkedIn",
    "reddit": "Reddit",
    "instagram": "Instagram",
}


def platform_configuration(settings: Settings) -> dict[str, dict]:
    meta_token = bool(settings.meta_access_token)
    configured = {
        "twitter": bool(settings.x_access_token),
        "threads": bool((settings.threads_access_token or settings.meta_access_token) and settings.threads_user_id),
        "linkedin": bool(settings.linkedin_access_token and settings.linkedin_author_urn),
        "reddit": bool(
            settings.reddit_client_id
            and settings.reddit_client_secret
            and settings.reddit_username
            and settings.reddit_password
        ),
        "instagram": bool((settings.instagram_access_token or meta_token) and settings.instagram_user_id),
    }
    required = {
        "twitter": ["X_ACCESS_TOKEN"],
        "threads": ["THREADS_ACCESS_TOKEN or META_ACCESS_TOKEN", "THREADS_USER_ID"],
        "linkedin": ["LINKEDIN_ACCESS_TOKEN", "LINKEDIN_AUTHOR_URN"],
        "reddit": ["REDDIT_CLIENT_ID", "REDDIT_CLIENT_SECRET", "REDDIT_USERNAME", "REDDIT_PASSWORD"],
        "instagram": ["INSTAGRAM_ACCESS_TOKEN or META_ACCESS_TOKEN", "INSTAGRAM_USER_ID"],
    }
    return {
        platform: {
            "label": PLATFORM_LABELS[platform],
            "configured": ready,
            "mode": "live" if ready else "demo" if settings.social_demo_enabled else "unavailable",
            "requiredEnv": required[platform],
        }
        for platform, ready in configured.items()
    }


def capabilities() -> dict:
    settings = get_settings()
    return {
        "success": True,
        "demoEnabled": settings.social_demo_enabled,
        "environment": settings.app_env,
        "platforms": platform_configuration(settings),
        "limits": {"twitter": 280, "threads": 500, "linkedin": 3000, "redditBody": 40000, "redditTitle": 300, "instagramCaption": 2200},
    }


def validate_broadcast(data: SocialBroadcastRequest) -> None:
    limits = {"twitter": 280, "threads": 500, "linkedin": 3000}
    for platform in data.platforms:
        if platform in limits and len(data.text) > limits[platform]:
            raise ValueError(f"{PLATFORM_LABELS[platform]} allows up to {limits[platform]} characters; this draft has {len(data.text)}.")
    if "reddit" in data.platforms:
        if not data.reddit_title or not data.reddit_title.strip():
            raise ValueError("Reddit needs a post title.")
        if not data.subreddit:
            raise ValueError("Reddit needs a subreddit.")


def _insert(conn, request_id: str, platform: str, content: str, mode: str, media_url: str | None = None,
            subreddit: str | None = None, title: str | None = None) -> str:
    publication_id = str(uuid4())
    conn.execute(
        """INSERT INTO social_publications
        (id, client_request_id, platform, content, media_url, subreddit, title, mode, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'publishing')""",
        (publication_id, f"{request_id}:{platform}", platform, content, media_url, subreddit, title, mode),
    )
    return publication_id


def _finish(conn, publication_id: str, result: PublishResult | None, error: str | None) -> None:
    conn.execute(
        """UPDATE social_publications
        SET status = ?, remote_id = ?, permalink = ?, error = ?
        WHERE id = ?""",
        ("published" if result else "failed", result.remote_id if result else None,
         result.permalink if result else None, error, publication_id),
    )


def _existing(conn, request_id: str, platforms: list[str]) -> list[dict] | None:
    placeholders = ",".join("?" for _ in platforms)
    keys = [f"{request_id}:{platform}" for platform in platforms]
    rows = conn.execute(
        f"SELECT * FROM social_publications WHERE client_request_id IN ({placeholders})",
        keys,
    ).fetchall()
    return [dict(row) for row in rows] if rows else None


def _overall(results: list[dict]) -> str:
    statuses = {row["status"] for row in results}
    if statuses == {"published"}:
        return "success"
    if "published" in statuses:
        return "partial"
    return "failed"


def publish_broadcast(data: SocialBroadcastRequest) -> dict:
    validate_broadcast(data)
    settings = get_settings()
    configuration = platform_configuration(settings)
    request_id = data.client_request_id or str(uuid4())
    conn = get_db()
    try:
        existing = _existing(conn, request_id, data.platforms)
        if existing:
            return {"success": _overall(existing) != "failed", "status": _overall(existing), "mode": "mixed" if len({r["mode"] for r in existing}) > 1 else existing[0]["mode"], "results": existing, "requestId": request_id, "duplicate": True}

        results = []
        modes = []
        for platform in data.platforms:
            mode = configuration[platform]["mode"]
            if mode == "unavailable":
                publication_id = _insert(conn, request_id, platform, data.text, mode, subreddit=data.subreddit, title=data.reddit_title)
                error = f"{PLATFORM_LABELS[platform]} API credentials are not configured."
                _finish(conn, publication_id, None, error)
                row = conn.execute("SELECT * FROM social_publications WHERE id = ?", (publication_id,)).fetchone()
                results.append(dict(row))
                modes.append(mode)
                continue

            publication_id = _insert(conn, request_id, platform, data.text, mode, subreddit=data.subreddit, title=data.reddit_title)
            conn.commit()
            result = None
            error = None
            try:
                if mode == "demo":
                    result = providers.demo_result(platform)
                elif platform == "twitter":
                    result = providers.publish_x(settings, data.text)
                elif platform == "threads":
                    result = providers.publish_threads(settings, data.text)
                elif platform == "linkedin":
                    result = providers.publish_linkedin(settings, data.text)
                elif platform == "reddit":
                    result = providers.publish_reddit(settings, data.text, data.reddit_title or "", data.subreddit or "")
            except Exception as exc:
                error = str(exc)[:300] if isinstance(exc, ProviderError) else f"{PLATFORM_LABELS[platform]} publishing failed. Check the server credentials and try again."
            _finish(conn, publication_id, result, error)
            conn.commit()
            row = conn.execute("SELECT * FROM social_publications WHERE id = ?", (publication_id,)).fetchone()
            results.append(dict(row))
            modes.append(mode)
        status = _overall(results)
        return {"success": status != "failed", "status": status, "mode": modes[0] if len(set(modes)) == 1 else "mixed", "results": results, "requestId": request_id}
    finally:
        conn.close()


def publish_instagram(data: InstagramPublishRequest) -> dict:
    settings = get_settings()
    configuration = platform_configuration(settings)["instagram"]
    if configuration["mode"] == "unavailable":
        raise ProviderError("Instagram API credentials are not configured and demo mode is disabled.")
    request_id = data.client_request_id or str(uuid4())
    conn = get_db()
    try:
        existing = _existing(conn, request_id, ["instagram"])
        if existing:
            return {"success": existing[0]["status"] == "published", "status": _overall(existing), "mode": existing[0]["mode"], "results": existing, "requestId": request_id, "duplicate": True}
        publication_id = _insert(conn, request_id, "instagram", data.caption, configuration["mode"], media_url=str(data.image_url))
        conn.commit()
        result = None
        error = None
        try:
            result = providers.demo_result("instagram") if configuration["mode"] == "demo" else providers.publish_instagram(settings, data.caption, str(data.image_url))
        except Exception as exc:
            error = str(exc)[:300] if isinstance(exc, ProviderError) else "Instagram publishing failed. Check the server credentials and image URL, then try again."
        _finish(conn, publication_id, result, error)
        conn.commit()
        row = dict(conn.execute("SELECT * FROM social_publications WHERE id = ?", (publication_id,)).fetchone())
        return {"success": bool(result), "status": _overall([row]), "mode": configuration["mode"], "results": [row], "requestId": request_id}
    finally:
        conn.close()


def publication_history(limit: int = 30) -> dict:
    conn = get_db()
    try:
        rows = conn.execute("SELECT * FROM social_publications ORDER BY created_at DESC, rowid DESC LIMIT ?", (limit,)).fetchall()
        return {"success": True, "publications": [dict(row) for row in rows]}
    finally:
        conn.close()
