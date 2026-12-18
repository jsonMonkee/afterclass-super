from __future__ import annotations

import asyncio
import base64
import hashlib
import hmac
import json
import sys
import time
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.config import get_settings
from app.main import app


def signed_session(payload: dict) -> str:
    settings = get_settings()
    secret = settings.auth_session_secret or "afterclass-local-development-secret-change-before-deploy"
    encoded = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
    signature = hmac.new(secret.encode(), encoded.encode(), hashlib.sha256).digest()
    return f"{encoded}.{base64.urlsafe_b64encode(signature).decode().rstrip('=')}"


async def request(method: str, path: str, **kwargs) -> httpx.Response:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        return await client.request(method, path, **kwargs)


def test_events_create_list_update_delete_flow() -> None:
    club_token = signed_session({
        "role": "club_lead",
        "clubId": "turing-club",
        "username": "club_turing",
        "exp": int(time.time() * 1000) + 60_000,
    })

    # Unauthenticated create is rejected
    unauth = asyncio.run(request(
        "POST",
        "/api/v1/events",
        json={
            "title": "Unauthorized Event",
            "organizer": "Unknown",
            "date": "Sat, Nov 28, 2026",
            "time": "4:00 PM",
            "location": "Block A",
        },
    ))
    assert unauth.status_code == 401

    # Club lead can create an event with custom accentColor and redirectUrl
    created = asyncio.run(request(
        "POST",
        "/api/v1/events",
        cookies={"afterclass_session": club_token},
        json={
            "title": "Turing AI Sprint",
            "description": "Build practical AI apps.",
            "organizer": "Turing Club",
            "date": "Sat, Nov 28, 2026",
            "time": "4:00 PM - 8:00 PM",
            "location": "Main Auditorium",
            "redirectUrl": "https://chat.whatsapp.com/example",
            "accentColor": "#EC4899",
            "badge": "TECH FEST",
        },
    ))
    assert created.status_code == 201
    event_id = created.json()["data"]["id"]
    assert created.json()["data"]["accentColor"] == "#EC4899"
    assert created.json()["data"]["status"] == "pending"

    # Pending event is hidden from public list until approved
    public_before = asyncio.run(request("GET", "/api/v1/events"))
    assert public_before.status_code == 200
    assert not any(item["id"] == event_id for item in public_before.json()["data"])

    # Admin list with include_pending=true sees it
    assert asyncio.run(request("GET", "/api/v1/events?include_pending=true")).status_code == 401
    admin_token = signed_session({
        "role": "superadmin", "username": "superadmin",
        "exp": int(time.time() * 1000) + 60_000,
    })
    pending_list = asyncio.run(request("GET", "/api/v1/events?include_pending=true", cookies={"afterclass_session": admin_token}))
    assert pending_list.status_code == 200
    assert any(item["id"] == event_id for item in pending_list.json()["data"])

    # Superadmin approves event -> goes live on public list
    approved = asyncio.run(request(
        "POST",
        f"/api/v1/events/{event_id}/approve",
        cookies={"afterclass_session": admin_token},
    ))
    assert approved.status_code == 200
    assert approved.json()["data"]["status"] == "approved"

    listed = asyncio.run(request("GET", "/api/v1/events"))
    assert listed.status_code == 200
    assert any(item["id"] == event_id for item in listed.json()["data"])

    # Superadmin can update and delete any event
    updated = asyncio.run(request(
        "PATCH",
        f"/api/v1/events/{event_id}",
        cookies={"afterclass_session": admin_token},
        json={"accentColor": "#2563EB"},
    ))
    assert updated.status_code == 200
    assert updated.json()["data"]["accentColor"] == "#2563EB"

    deleted = asyncio.run(request(
        "DELETE",
        f"/api/v1/events/{event_id}",
        cookies={"afterclass_session": admin_token},
    ))
    assert deleted.status_code == 200
    assert deleted.json()["deletedId"] == event_id


def test_events_webhook_ingest() -> None:
    bad = asyncio.run(request(
        "POST",
        "/api/v1/events/webhook",
        headers={"X-Webhook-Token": "wrong"},
        json={
            "title": "Bot Event",
            "organizer": "Telegram Bot",
            "date": "Sun, Nov 29, 2026",
            "time": "5:00 PM",
            "location": "OAT",
        },
    ))
    assert bad.status_code == 401

    ok = asyncio.run(request(
        "POST",
        "/api/v1/events/webhook",
        headers={"X-Webhook-Token": "afterclass-pytest-events-webhook-secret"},
        json={
            "title": "Bot Event",
            "organizer": "Telegram Bot",
            "date": "Sun, Nov 29, 2026",
            "time": "5:00 PM",
            "location": "OAT",
            "accentColor": "#059669",
        },
    ))
    assert ok.status_code == 201
    assert ok.json()["data"]["createdBy"] == "telegram-webhook"

