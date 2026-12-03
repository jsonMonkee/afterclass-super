import asyncio
import base64
import hashlib
import hmac
import json
import time

import pytest
from httpx import ASGITransport, AsyncClient

from app.core import local_db
from app.core.config import get_settings
from app.main import app
from app.modules.socials import service


async def request(method: str, path: str, **kwargs):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        if kwargs.get("cookies"):
            client.cookies.update(kwargs.pop("cookies"))
        return await client.request(method, path, **kwargs)


def signed_session(role: str) -> str:
    secret = get_settings().auth_session_secret or "afterclass-local-development-secret-change-before-deploy"
    payload = {"role": role, "exp": int(time.time() * 1000) + 60_000}
    encoded = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
    signature = hmac.new(secret.encode(), encoded.encode(), hashlib.sha256).digest()
    return f"{encoded}.{base64.urlsafe_b64encode(signature).decode().rstrip('=')}"


@pytest.fixture
def social_db(tmp_path, monkeypatch):
    monkeypatch.setattr(local_db, "DB_PATH", tmp_path / "socials.db")
    local_db.init_db()
    settings = get_settings()
    for field in (
        "x_access_token", "threads_access_token", "threads_user_id", "linkedin_access_token",
        "linkedin_author_urn", "reddit_client_id", "reddit_client_secret", "reddit_username",
        "reddit_password", "instagram_access_token", "instagram_user_id", "meta_access_token",
    ):
        monkeypatch.setattr(settings, field, None)
    monkeypatch.setattr(settings, "socials_demo_mode", True)
    return settings


def test_capabilities_include_reddit_and_demo_mode(social_db):
    response = asyncio.run(request("GET", "/api/v1/socials/capabilities"))
    assert response.status_code == 200
    data = response.json()
    assert data["demoEnabled"] is True
    assert data["platforms"]["reddit"]["mode"] == "demo"
    assert data["limits"]["instagramCaption"] == 2200


def test_publish_requires_superadmin(social_db):
    payload = {"text": "Campus update", "platforms": ["twitter"]}
    assert asyncio.run(request("POST", "/api/v1/socials/publish", json=payload)).status_code == 401
    response = asyncio.run(request(
        "POST", "/api/v1/socials/publish", json=payload,
        cookies={"afterclass_session": signed_session("club_lead")},
    ))
    assert response.status_code == 403


def test_demo_broadcast_persists_each_platform_and_is_idempotent(social_db):
    payload = {
        "text": "Campus update",
        "platforms": ["twitter", "threads", "linkedin", "reddit"],
        "reddit_title": "Campus update",
        "subreddit": "amityuniversity",
        "client_request_id": "broadcast-test-1",
    }
    response = asyncio.run(request(
        "POST", "/api/v1/socials/publish", json=payload,
        cookies={"afterclass_session": signed_session("superadmin")},
    ))
    assert response.status_code == 200
    data = response.json()
    assert data["mode"] == "demo"
    assert data["status"] == "success"
    assert len(data["results"]) == 4
    assert all(row["status"] == "published" and row["remote_id"].startswith("demo-") for row in data["results"])

    duplicate = asyncio.run(request(
        "POST", "/api/v1/socials/publish", json=payload,
        cookies={"afterclass_session": signed_session("superadmin")},
    )).json()
    assert duplicate["duplicate"] is True
    history = asyncio.run(request(
        "GET", "/api/v1/socials/publications",
        cookies={"afterclass_session": signed_session("superadmin")},
    )).json()
    assert len(history["publications"]) == 4


def test_platform_validation_and_reddit_fields(social_db):
    too_long = {"text": "x" * 281, "platforms": ["twitter"]}
    response = asyncio.run(request(
        "POST", "/api/v1/socials/publish", json=too_long,
        cookies={"afterclass_session": signed_session("superadmin")},
    ))
    assert response.status_code == 422
    assert "280" in response.json()["detail"]

    missing_reddit = {"text": "Update", "platforms": ["reddit"]}
    response = asyncio.run(request(
        "POST", "/api/v1/socials/publish", json=missing_reddit,
        cookies={"afterclass_session": signed_session("superadmin")},
    ))
    assert response.status_code == 422
    assert "title" in response.json()["detail"]


def test_instagram_has_a_separate_image_flow(social_db):
    response = asyncio.run(request(
        "POST", "/api/v1/socials/instagram/publish",
        json={"caption": "Freshers meetup", "image_url": "https://example.com/poster.jpg"},
        cookies={"afterclass_session": signed_session("superadmin")},
    ))
    assert response.status_code == 200
    data = response.json()
    assert data["mode"] == "demo"
    assert data["results"][0]["media_url"] == "https://example.com/poster.jpg"

    missing_image = asyncio.run(request(
        "POST", "/api/v1/socials/instagram/publish", json={"caption": "No image"},
        cookies={"afterclass_session": signed_session("superadmin")},
    ))
    assert missing_image.status_code == 422


def test_live_provider_failure_returns_partial_result(social_db, monkeypatch):
    monkeypatch.setattr(social_db, "x_access_token", "test-token")

    def fail_x(_settings, _text):
        raise service.providers.ProviderError("X token expired")

    monkeypatch.setattr(service.providers, "publish_x", fail_x)
    monkeypatch.setattr(service.providers, "demo_result", lambda platform: service.providers.PublishResult(f"demo-{platform}"))
    data = service.publish_broadcast(service.SocialBroadcastRequest(text="Update", platforms=["twitter", "linkedin"]))
    assert data["status"] == "partial"
    assert data["mode"] == "mixed"
    assert data["results"][0]["status"] == "failed"
    assert "expired" in data["results"][0]["error"]
    assert data["results"][1]["status"] == "published"


def test_instagram_posts_do_not_seed_fake_metrics(social_db):
    response = asyncio.run(request("GET", "/api/v1/socials/posts"))
    assert response.status_code == 200
    assert response.json()["posts"] == []
    sync = asyncio.run(request("POST", "/api/v1/socials/posts/sync"))
    assert sync.status_code == 503


def test_superadmin_can_prepare_social_image_upload(social_db):
    response = asyncio.run(request(
        "POST", "/api/v1/uploads/sign",
        json={"scope": "social", "fileType": "image/jpeg", "fileSize": 1000},
        cookies={"afterclass_session": signed_session("superadmin")},
    ))
    assert response.status_code == 200
    assert response.json()["success"] is True
