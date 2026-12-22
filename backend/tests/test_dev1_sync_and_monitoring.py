from __future__ import annotations

import asyncio
import base64
import hashlib
import hmac
import json
import time
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest
from httpx import ASGITransport, AsyncClient

from app.core import local_db
from app.core.config import get_settings
from app.main import app
from app.modules.clubs import router as clubs_router
from app.modules.dhanda import businesses as dhanda_businesses
from app.modules.dhanda import listings as dhanda_listings
from app.modules.dhanda import promotions as dhanda_promotions

SESSION_SECRET = "dev1-sync-monitoring-test-secret-32chars"


async def request(method: str, path: str, **kwargs):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        cookies = kwargs.pop("cookies", None)
        if cookies:
            client.cookies.update(cookies)
        return await client.request(method, path, **kwargs)


def signed_cookie(role: str, **extra) -> dict:
    username = extra.pop("username", f"test-{role}")
    payload = {"role": role, "exp": int(time.time() * 1000) + 60_000, **extra}
    if username is not None:
        payload["username"] = username
    encoded = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
    signature = hmac.new(SESSION_SECRET.encode(), encoded.encode(), hashlib.sha256).digest()
    token = f"{encoded}.{base64.urlsafe_b64encode(signature).decode().rstrip('=')}"
    return {"afterclass_session": token}


@pytest.fixture
def isolated_env(tmp_path, monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "auth_session_secret", SESSION_SECRET)
    monkeypatch.setattr(settings, "app_env", "development")
    monkeypatch.setattr(settings, "socials_demo_mode", True)
    monkeypatch.setattr(settings, "onboarding_webhook_secret", "test-onboarding-secret-that-is-at-least-32-characters")
    monkeypatch.setattr(local_db, "DB_PATH", tmp_path / "dev1.db")
    local_db.init_db()
    yield settings


def test_onboarding_webhook_and_admin_provisioned_account_lifecycle(isolated_env):
    # 1. Bad webhook token rejected
    bad = asyncio.run(request(
        "POST", "/api/v1/onboarding/webhook",
        headers={"X-Webhook-Token": "wrong"},
        json={"applicantType": "dhanda", "name": "Kabir", "email": "kabir@amity.edu", "clubOrBusinessName": "Late Night Cravings"},
    ))
    assert bad.status_code == 401

    # 2. Valid Google Form webhook submission
    ok = asyncio.run(request(
        "POST", "/api/v1/onboarding/webhook",
        headers={"X-Webhook-Token": "test-onboarding-secret-that-is-at-least-32-characters"},
        json={
            "applicantType": "dhanda",
            "name": "Kabir Mehta",
            "email": "kabir@amity.edu",
            "phone": "+91 98745 11223",
            "instagram": "@latenight.amity",
            "clubOrBusinessName": "Late Night Cravings",
            "category": "Bakes & Treats",
            "website": "https://latenight.example.com",
            "promotionInterest": "Homepage Main Banner",
        },
    ))
    assert ok.status_code == 201
    app_id = ok.json()["data"]["id"]
    assert ok.json()["data"]["status"] == "pending"

    admin_cookies = signed_cookie("superadmin", username="superadmin")
    listed = asyncio.run(request("GET", "/api/v1/admin/onboarding?status=pending", cookies=admin_cookies))
    assert listed.status_code == 200
    assert any(row["id"] == app_id for row in listed.json()["data"])

    # 3. Super Admin provisions account from application
    created = asyncio.run(request(
        "POST", "/api/v1/admin/accounts",
        cookies=admin_cookies,
        json={
            "username": "vendor_kabir",
            "email": "kabir@amity.edu",
            "fullName": "Kabir Mehta",
            "role": "dhanda_vendor",
            "phone": "+91 98745 11223",
            "instagram": "@latenight.amity",
            "businessName": "Late Night Cravings",
            "category": "Bakes & Treats",
            "applicationId": app_id,
        },
    ))
    assert created.status_code == 201
    account = created.json()["account"]
    temp_pw = created.json()["temporaryPassword"]
    assert len(temp_pw) >= 8

    # Application moved to provisioned
    pending_after = asyncio.run(request("GET", "/api/v1/admin/onboarding?status=pending", cookies=admin_cookies))
    assert not any(row["id"] == app_id for row in pending_after.json()["data"])

    # 4. Provisioned user can log in with issued credentials
    login_ok = asyncio.run(request("POST", "/api/v1/auth/login", json={"username": "vendor_kabir", "password": temp_pw}))
    assert login_ok.status_code == 200
    assert login_ok.json()["user"]["role"] == "dhanda_vendor"

    # 5. Super Admin pauses account -> login blocked (403)
    paused = asyncio.run(request(
        "PATCH", f"/api/v1/admin/accounts/{account['id']}/status",
        cookies=admin_cookies, json={"status": "paused"},
    ))
    assert paused.status_code == 200
    assert paused.json()["account"]["status"] == "paused"

    login_paused = asyncio.run(request("POST", "/api/v1/auth/login", json={"username": "vendor_kabir", "password": temp_pw}))
    assert login_paused.status_code == 403

    # 6. Reactivate & reset password
    reactivated = asyncio.run(request(
        "PATCH", f"/api/v1/admin/accounts/{account['id']}/status",
        cookies=admin_cookies, json={"status": "active"},
    ))
    assert reactivated.status_code == 200

    reset = asyncio.run(request(
        "POST", f"/api/v1/admin/accounts/{account['id']}/reset-password",
        cookies=admin_cookies, json={},
    ))
    assert reset.status_code == 200
    new_pw = reset.json()["temporaryPassword"]
    assert asyncio.run(request("POST", "/api/v1/auth/login", json={"username": "vendor_kabir", "password": new_pw})).status_code == 200


def test_event_reject_resubmit_and_approve_and_share_flow(isolated_env):
    club_cookies = signed_cookie("club_lead", username="club_turing", clubId="turing-club")
    admin_cookies = signed_cookie("superadmin", username="superadmin")

    created = asyncio.run(request(
        "POST", "/api/v1/events",
        cookies=club_cookies,
        json={
            "title": "HackNight 2026",
            "description": "24-hour build sprint",
            "organizer": "Amity Turing Club",
            "date": "Dec 12, 2026",
            "time": "6:00 PM - 9:00 PM",
            "location": "Block A Auditorium",
            "image": "https://images.unsplash.com/photo-1523580494863-6f3031224c94?w=800",
            "imageAspect": "4:5",
        },
    ))
    assert created.status_code == 201
    evt = created.json()["data"]
    assert evt["status"] == "pending"
    assert evt["imageAspect"] == "4:5"

    # Club lead sees it in /mine
    mine = asyncio.run(request("GET", "/api/v1/events/mine", cookies=club_cookies))
    assert mine.status_code == 200
    assert any(item["id"] == evt["id"] and item["status"] == "pending" for item in mine.json()["data"])

    # Super Admin rejects with feedback reason
    rejected = asyncio.run(request(
        "POST", f"/api/v1/events/{evt['id']}/reject",
        cookies=admin_cookies,
        json={"reason": "Add registration link before going live."},
    ))
    assert rejected.status_code == 200
    assert rejected.json()["data"]["status"] == "rejected"
    assert "registration link" in rejected.json()["data"]["rejectionReason"]

    # Club lead edits rejected event -> automatically returns to pending
    resubmitted = asyncio.run(request(
        "PATCH", f"/api/v1/events/{evt['id']}",
        cookies=club_cookies,
        json={"redirectUrl": "https://forms.gle/hacknight"},
    ))
    assert resubmitted.status_code == 200
    assert resubmitted.json()["data"]["status"] == "pending"
    assert resubmitted.json()["data"]["rejectionReason"] is None

    # Super Admin approves + cross-posts to demo socials
    shared = asyncio.run(request(
        "POST", f"/api/v1/events/{evt['id']}/approve-and-share",
        cookies=admin_cookies,
        json={"platforms": ["twitter", "linkedin", "instagram"]},
    ))
    assert shared.status_code == 200
    assert shared.json()["data"]["status"] == "approved"
    assert shared.json()["social"]["broadcast"]["status"] == "success"
    assert shared.json()["social"]["instagram"]["status"] == "success"
    assert shared.json()["social"]["instagram"]["results"][0]["status"] == "published"


def test_allowed_origins_supports_multiple_portals(isolated_env):
    isolated_env.cors_allowed_origins = "https://afterclass.com, https://super.afterclass.com"
    assert "https://afterclass.com" in isolated_env.allowed_origins
    assert "https://super.afterclass.com" in isolated_env.allowed_origins


def test_club_card_accent_color_and_avatar_persist(isolated_env, monkeypatch):
    captured = {}

    def fake_update_club(_client, campus_id, club_id, changes):
        captured.update(changes)
        return {
            "id": club_id,
            "campus_id": campus_id,
            "name": "Turing Club",
            "category": "Coding and technology",
            "accent_color": changes.get("accent_color"),
            "avatar": changes.get("avatar"),
        }

    monkeypatch.setattr(clubs_router, "database", lambda: object())
    monkeypatch.setattr(clubs_router.service.repository, "update_club", fake_update_club)

    cookies = signed_cookie("club_lead", username="club_turing", clubId="turing-club")
    resp = asyncio.run(request(
        "PATCH", "/api/v1/clubs",
        cookies=cookies,
        json={"clubId": "turing-club", "accentColor": "#2563EB", "avatar": "🤖"},
    ))
    assert resp.status_code == 200
    assert resp.json()["data"]["accentColor"] == "#2563EB"
    assert resp.json()["data"]["avatar"] == "🤖"
    assert captured["accent_color"] == "#2563EB"


def test_dhanda_business_sync_and_pause_filtering(isolated_env, monkeypatch):
    biz_id = "11111111-1111-1111-1111-111111111111"
    owner_id = "22222222-2222-2222-2222-222222222222"
    now_iso = datetime.now(timezone.utc)

    store = {
        "dhanda_businesses": [
            {
                "id": biz_id,
                "campus_id": "auk",
                "auth_user_id": owner_id,
                "business_name": "Campus Craft Studio",
                "owner_name": "Ananya Sen",
                "owner_email": "ananya@amity.edu",
                "whatsapp": "919830000000",
                "phone": "+91 98300 00000",
                "instagram": "@campuscraft.amity",
                "website": "https://afterclass.com",
                "category": "Design & Merch",
                "description": "Custom merch",
                "tagline": "Handcrafted merch",
                "price_range": "₹199 - ₹999",
                "logo_url": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300",
                "image_url": "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=900",
                "status": "active",
                "email_verified_at": now_iso.isoformat(),
                "registered_at": now_iso.isoformat(),
                "created_at": now_iso.isoformat(),
            }
        ],
        "dhanda_listings": [
            {
                "id": "listing-1",
                "campus_id": "auk",
                "business_id": biz_id,
                "title": "Custom Hoodie Print",
                "seller_name": "Ananya Sen",
                "category": "Design & Creative",
                "price": 499,
                "status": "active",
                "created_at": now_iso.isoformat(),
            }
        ],
        "dhanda_promotions": [
            {
                "id": "promo-1",
                "campus_id": "auk",
                "business_id": biz_id,
                "tier": "Homepage Main Banner",
                "status": "active",
                "amount_paise": 29900,
                "business_name": "Campus Craft Studio",
                "owner_name": "Ananya Sen",
                "whatsapp": "919830000000",
                "starts_at": (now_iso - timedelta(hours=1)).isoformat(),
                "ends_at": (now_iso + timedelta(days=6)).isoformat(),
                "created_at": now_iso.isoformat(),
            }
        ],
        "portal_accounts": [],
    }

    class FakeTableQuery:
        def __init__(self, table_name: str):
            self.table_name = table_name
            self.filters: list = []
            self.op = "select"
            self.payload = None
            self.single_mode = False

        def select(self, *_args):
            return self

        def update(self, data: dict):
            self.op = "update"
            self.payload = data
            return self

        def insert(self, data: dict):
            self.op = "insert"
            self.payload = data
            return self

        def eq(self, col: str, val):
            self.filters.append(lambda r: str(r.get(col)) == str(val))
            return self

        def in_(self, col: str, vals):
            allowed = {str(v) for v in vals}
            self.filters.append(lambda r: str(r.get(col)) in allowed)
            return self

        def lte(self, col: str, val):
            self.filters.append(lambda r: str(r.get(col) or "") <= str(val))
            return self

        def gt(self, col: str, val):
            self.filters.append(lambda r: str(r.get(col) or "") > str(val))
            return self

        def order(self, *_args, **_kwargs):
            return self

        def single(self):
            self.single_mode = True
            return self

        def maybe_single(self):
            self.single_mode = True
            return self

        def execute(self):
            rows = store.setdefault(self.table_name, [])
            if self.op == "insert":
                rows.append(self.payload)
                return SimpleNamespace(data=self.payload if self.single_mode else [self.payload])
            matched = [r for r in rows if all(fn(r) for fn in self.filters)]
            if self.op == "update":
                for r in matched:
                    r.update(self.payload)
            if self.single_mode:
                return SimpleNamespace(data=matched[0] if matched else None)
            return SimpleNamespace(data=matched)

    class FakeSupabase:
        def table(self, name: str):
            return FakeTableQuery(name)

    fake_sb = FakeSupabase()
    monkeypatch.setattr(dhanda_businesses, "get_supabase_client", lambda: fake_sb)
    monkeypatch.setattr(dhanda_businesses, "database", lambda _msg="": fake_sb)
    monkeypatch.setattr(dhanda_listings, "database", lambda _msg="": fake_sb)
    monkeypatch.setattr(dhanda_promotions, "_db", lambda: fake_sb)

    # 1. Public businesses & listings & promotions all visible while active
    assert len(asyncio.run(request("GET", "/api/v1/dhanda/businesses")).json()["data"]) == 1
    assert asyncio.run(request("GET", "/api/v1/dhanda/listings")).json()["count"] == 1
    assert len(asyncio.run(request("GET", "/api/v1/dhanda/promotions")).json()["banners"]) == 1

    # 2. Vendor updates storefront profile (logo, website, description)
    vendor_cookies = signed_cookie("dhanda_vendor", id=owner_id, businessId=biz_id, username=None)
    updated = asyncio.run(request(
        "PATCH", "/api/v1/dhanda/businesses",
        cookies=vendor_cookies,
        json={"website": "https://craftstudio.in", "tagline": "Updated live tagline"},
    ))
    assert updated.status_code == 200
    assert updated.json()["business"]["website"] == "https://craftstudio.in"

    # 3. Super Admin pauses store -> hidden from public businesses, listings, and banners!
    admin_cookies = signed_cookie("superadmin", username="superadmin")
    paused = asyncio.run(request(
        "PATCH", f"/api/v1/admin/dhanda/businesses/{biz_id}",
        cookies=admin_cookies,
        json={"status": "paused"},
    ))
    assert paused.status_code == 200
    assert paused.json()["business"]["status"] == "paused"
    assert len(asyncio.run(request("GET", "/api/v1/dhanda/businesses")).json()["data"]) == 0
    assert asyncio.run(request("GET", "/api/v1/dhanda/listings")).json()["count"] == 0
    assert len(asyncio.run(request("GET", "/api/v1/dhanda/promotions")).json()["banners"]) == 0
    # Superadmin still sees paused stores in admin endpoint
    assert len(asyncio.run(request("GET", "/api/v1/admin/dhanda/businesses", cookies=admin_cookies)).json()["data"]) == 1


def test_monitoring_overview_logs_and_pilot_feedback(isolated_env):
    club_cookies = signed_cookie("club_lead", username="club_turing", clubId="turing-club")
    admin_cookies = signed_cookie("superadmin", username="superadmin")

    # Provision an account and trigger activity + feedback
    asyncio.run(request(
        "POST", "/api/v1/admin/accounts",
        cookies=admin_cookies,
        json={"username": "club_turing", "email": "turing@amity.edu", "fullName": "Turing Lead", "role": "club_lead", "clubId": "turing-club"},
    ))
    asyncio.run(request(
        "POST", "/api/v1/events",
        cookies=club_cookies,
        json={"title": "Pilot Event", "organizer": "Turing Club", "date": "Dec 20", "time": "5 PM", "location": "Lab 2"},
    ))
    fb = asyncio.run(request(
        "POST", "/api/v1/feedback",
        cookies=club_cookies,
        json={"category": "ux", "message": "Time picker works great on mobile.", "pageUrl": "/club-portal"},
    ))
    assert fb.status_code == 201
    fb_id = fb.json()["data"]["id"]

    overview = asyncio.run(request("GET", "/api/v1/admin/monitoring/overview", cookies=admin_cookies))
    assert overview.status_code == 200
    summary = overview.json()["summary"]
    assert summary["totalClubAccounts"] >= 1
    assert summary["pendingEvents"] >= 1
    assert summary["openFeedback"] >= 1

    logs = asyncio.run(request("GET", "/api/v1/admin/monitoring/logs?kind=activity", cookies=admin_cookies))
    assert logs.status_code == 200
    assert logs.json()["count"] >= 1

    resolved = asyncio.run(request(
        "PATCH", f"/api/v1/admin/feedback/{fb_id}",
        cookies=admin_cookies,
        json={"status": "resolved"},
    ))
    assert resolved.status_code == 200
    assert resolved.json()["data"]["status"] == "resolved"


def test_supabase_storage_url_resolution_and_dhanda_submission_sync(isolated_env, monkeypatch):
    from app.core import storage_urls
    from app.modules import admin as admin_mod

    storage_urls._SIGNED_URL_CACHE.clear()
    isolated_env.supabase_url = "https://proj123.supabase.co/"
    isolated_env.supabase_storage_bucket = "afterclass-images"

    # 1. Parsing handles public URLs, signed URLs, storage:// URIs, relative paths, and ignores non-Supabase/local paths
    assert storage_urls.parse_supabase_storage_ref(
        "https://proj123.supabase.co/storage/v1/object/public/afterclass-images/dhanda/biz/cover.png",
        supabase_url=isolated_env.supabase_url,
    ) == ("afterclass-images", "dhanda/biz/cover.png")
    assert storage_urls.parse_supabase_storage_ref(
        "https://proj123.supabase.co/storage/v1/object/sign/dhanda-assets/logos/a.webp?token=old",
        supabase_url=isolated_env.supabase_url,
    ) == ("dhanda-assets", "logos/a.webp")
    assert storage_urls.parse_supabase_storage_ref(
        "dhanda/biz/logo.jpg",
        supabase_url=isolated_env.supabase_url,
    ) == ("afterclass-images", "dhanda/biz/logo.jpg")
    assert storage_urls.parse_supabase_storage_ref("https://res.cloudinary.com/demo/image/upload/x.jpg") is None
    assert storage_urls.parse_supabase_storage_ref("/images/login-mobile-bg.jpg") is None

    # 2. Submissions endpoint resolves Supabase paths/URLs and approval syncs to dhanda_listings & dhanda_businesses
    tables = {
        "profile_submissions": [
            {
                "id": "ps-1",
                "profile_type": "dhanda",
                "name": "Rohan Das",
                "email": "rohan@amity.edu",
                "organization": "Midnight Maggi",
                "category": "Bakes & Treats",
                "tagline": "Hot snacks after 10 PM",
                "whatsapp": "919830011223",
                "cover_image_url": "dhanda/midnight/cover.png",
                "logo_url": "https://proj123.supabase.co/storage/v1/object/public/afterclass-images/dhanda/midnight/logo.png",
                "status": "pending",
            }
        ],
        "dhanda_listings": [],
        "dhanda_businesses": [],
    }

    class FakeBucket:
        def __init__(self, bucket_id: str):
            self.bucket_id = bucket_id

        def create_signed_urls(self, paths, expires_in):
            return [
                {
                    "path": p,
                    "signedUrl": f"https://proj123.supabase.co/storage/v1/object/sign/{self.bucket_id}/{p}?token=fresh-{expires_in}",
                    "error": None,
                }
                for p in paths
            ]

        def get_public_url(self, path):
            return f"https://proj123.supabase.co/storage/v1/object/public/{self.bucket_id}/{path}"

    class FakeStorage:
        def from_(self, bucket_id: str):
            return FakeBucket(bucket_id)

    class FakeTable:
        def __init__(self, name: str):
            self.name = name
            self.op = "select"
            self.payload = None
            self.filters = []

        def select(self, *_args):
            return self

        def order(self, *_args, **_kwargs):
            return self

        def limit(self, *_args):
            return self

        def eq(self, col: str, val):
            self.filters.append((col, val))
            return self

        def update(self, data: dict):
            self.op = "update"
            self.payload = data
            return self

        def upsert(self, data: dict, **_kwargs):
            self.op = "upsert"
            self.payload = data
            return self

        def execute(self):
            rows = tables.setdefault(self.name, [])
            if self.op == "upsert":
                rows.append(self.payload)
                return SimpleNamespace(data=[self.payload])
            matched = [r for r in rows if all(str(r.get(c)) == str(v) for c, v in self.filters)]
            if self.op == "update":
                for r in matched:
                    r.update(self.payload)
            return SimpleNamespace(data=matched)

    class FakeSupabase:
        def __init__(self):
            self.storage = FakeStorage()

        def table(self, name: str):
            return FakeTable(name)

    fake_sb = FakeSupabase()
    monkeypatch.setattr(admin_mod, "optional_supabase_client", lambda: fake_sb)

    admin_cookies = signed_cookie("superadmin", username="superadmin")
    subs = asyncio.run(request("GET", "/api/v1/admin/submissions", cookies=admin_cookies))
    assert subs.status_code == 200
    sub_row = subs.json()["submissions"][0]
    assert "token=fresh-3600" in sub_row["cover_image_url"]
    assert "token=fresh-3600" in sub_row["logo_url"]

    approved = asyncio.run(request(
        "PATCH", "/api/v1/admin/submissions/ps-1",
        cookies=admin_cookies,
        json={"status": "approved"},
    ))
    assert approved.status_code == 200
    assert len(tables["dhanda_listings"]) == 1
    assert len(tables["dhanda_businesses"]) == 1
    assert tables["dhanda_businesses"][0]["logo_url"].endswith("logo.png")
    assert tables["dhanda_businesses"][0]["image_url"] == "dhanda/midnight/cover.png"

    # 3. Superadmin can request upload signing for dhanda scope
    sign_resp = asyncio.run(request(
        "POST", "/api/v1/uploads/sign",
        cookies=admin_cookies,
        json={"scope": "dhanda", "fileType": "image/png", "fileSize": 2048},
    ))
    assert sign_resp.status_code == 200
    assert sign_resp.json()["success"] is True
