import asyncio
import base64
import hashlib
import hmac
import json
import time
from importlib import import_module

import pytest
from httpx import ASGITransport, AsyncClient

from app.core import local_db
from app.core.config import get_settings
from app.main import app
from app.modules.clubs import router as clubs_router

systemsettings = import_module("app.modules.systemsettings.router")
from app.modules.payments import router as payments_router

SESSION_SECRET = "admin-action-test-secret-that-is-long-enough"


async def request(method: str, path: str, **kwargs):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        if kwargs.get("cookies"):
            client.cookies.update(kwargs.pop("cookies"))
        return await client.request(method, path, **kwargs)


def session_cookie(role: str = "superadmin") -> dict:
    payload = {"role": role, "username": "test-admin", "exp": int(time.time() * 1000) + 60_000}
    encoded = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
    secret = get_settings().auth_session_secret or SESSION_SECRET
    signature = hmac.new(secret.encode(), encoded.encode(), hashlib.sha256).digest()
    token = f"{encoded}.{base64.urlsafe_b64encode(signature).decode().rstrip('=')}"
    return {"afterclass_session": token}


@pytest.fixture
def admin_db(tmp_path, monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "auth_session_secret", SESSION_SECRET)
    monkeypatch.setattr(settings, "app_env", "development")
    monkeypatch.setattr(local_db, "DB_PATH", tmp_path / "admin.db")
    local_db.init_db()
    yield settings
    get_settings.cache_clear()


@pytest.mark.parametrize("method,path", [
    ("GET", "/api/v1/settings"),
    ("GET", "/api/v1/apikeys"),
    ("GET", "/api/v1/payments/orders"),
    ("GET", "/api/v1/admin/status"),
    ("GET", "/api/v1/admin/events"),
    ("GET", "/api/v1/admin/audit"),
    ("POST", "/api/v1/notices"),
    ("DELETE", "/api/v1/notices/missing"),
    ("POST", "/api/v1/forms"),
    ("DELETE", "/api/v1/forms/missing"),
])
def test_sensitive_admin_routes_require_superadmin(admin_db, method, path):
    kwargs = {"json": {}} if method == "POST" else {}
    assert asyncio.run(request(method, path, **kwargs)).status_code == 401
    response = asyncio.run(request(method, path, cookies=session_cookie("club_lead"), **kwargs))
    assert response.status_code == 403


def test_notice_and_form_deletes_do_not_report_false_success(admin_db):
    cookies = session_cookie()
    notice = asyncio.run(request(
        "POST", "/api/v1/notices", cookies=cookies,
        json={"title": "Exam schedule", "excerpt": "The revised schedule is available."},
    ))
    assert notice.status_code == 201
    notice_id = notice.json()["notice"]["id"]
    assert asyncio.run(request("DELETE", f"/api/v1/notices/{notice_id}", cookies=cookies)).status_code == 200
    assert asyncio.run(request("DELETE", f"/api/v1/notices/{notice_id}", cookies=cookies)).status_code == 404

    form = asyncio.run(request(
        "POST", "/api/v1/forms", cookies=cookies,
        json={"title": "Club recruitment", "google_form_url": "forms.gle/example"},
    ))
    assert form.status_code == 201
    assert form.json()["form"]["google_form_url"] == "https://forms.gle/example"
    form_id = form.json()["form"]["id"]
    assert asyncio.run(request("DELETE", f"/api/v1/forms/{form_id}", cookies=cookies)).status_code == 200
    assert asyncio.run(request("DELETE", f"/api/v1/forms/{form_id}", cookies=cookies)).status_code == 404


def test_api_keys_are_encrypted_redacted_and_revealed_explicitly(admin_db):
    cookies = session_cookie()
    created = asyncio.run(request(
        "POST", "/api/v1/apikeys", cookies=cookies,
        json={"label": "Test provider", "key_value": "super-secret-token-1234", "category": "Testing"},
    ))
    assert created.status_code == 200
    key_id = created.json()["data"]["id"]
    assert "key_value" not in created.json()["data"]

    listed = asyncio.run(request("GET", "/api/v1/apikeys", cookies=cookies)).json()["data"][0]
    assert "key_value" not in listed
    assert listed["hint"].endswith("1234")
    conn = local_db.get_db()
    stored = conn.execute("SELECT key_value FROM api_keys WHERE id = ?", (key_id,)).fetchone()["key_value"]
    conn.close()
    assert stored.startswith("enc:v1:")
    assert "super-secret-token-1234" not in stored

    revealed = asyncio.run(request("GET", f"/api/v1/apikeys/{key_id}/reveal", cookies=cookies))
    assert revealed.json()["data"]["key_value"] == "super-secret-token-1234"


def test_settings_redact_and_preserve_blank_secrets(admin_db, tmp_path, monkeypatch):
    env_path = tmp_path / ".env"
    env_path.write_text(
        f'AUTH_SESSION_SECRET="{SESSION_SECRET}"\nRAZORPAY_KEY_SECRET="existing-secret"\nGROQ_API_KEY="existing-groq"\n',
        encoding="utf-8",
    )
    monkeypatch.setattr(systemsettings, "ENV_PATH", env_path)
    cookies = session_cookie()
    before = asyncio.run(request("GET", "/api/v1/settings", cookies=cookies)).json()["data"]
    assert before["razorpay_key_secret"] == ""
    assert before["razorpay_key_secret_configured"] is True

    saved = asyncio.run(request(
        "POST", "/api/v1/settings", cookies=cookies,
        json={"razorpay_key_id": "rzp_test_example", "razorpay_key_secret": "", "groq_api_key": ""},
    ))
    assert saved.status_code == 200
    content = env_path.read_text(encoding="utf-8")
    assert 'RAZORPAY_KEY_SECRET="existing-secret"' in content
    assert 'GROQ_API_KEY="existing-groq"' in content
    after = asyncio.run(request("GET", "/api/v1/settings", cookies=session_cookie())).json()["data"]
    assert after["razorpay_key_id"] == "rzp_test_example"
    assert after["groq_api_key"] == ""


def test_event_featuring_csv_export_and_audit_persist(admin_db):
    cookies = session_cookie()
    featured = asyncio.run(request(
        "POST", "/api/v1/admin/events/test-event/feature", cookies=cookies,
        json={"title": "Test Event", "featured": True},
    ))
    assert featured.status_code == 200
    states = asyncio.run(request("GET", "/api/v1/admin/events", cookies=cookies)).json()["events"]
    assert states[0]["featured"] is True

    conn = local_db.get_db()
    with conn:
        conn.execute(
            "INSERT INTO event_registrations (id, event_id, student_name, student_email) VALUES (?, ?, ?, ?)",
            ("reg-1", "test-event", "=formula", "student@example.com"),
        )
    conn.close()
    exported = asyncio.run(request("GET", "/api/v1/admin/events/test-event/registrations.csv", cookies=cookies))
    assert exported.status_code == 200
    assert "text/csv" in exported.headers["content-type"]
    assert "'=formula" in exported.text
    assert "student@example.com" in exported.text
    empty = asyncio.run(request("GET", "/api/v1/admin/events/other-event/registrations.csv", cookies=cookies))
    assert "Student name" in empty.text
    assert len(empty.text.strip().splitlines()) == 1

    audit = asyncio.run(request("GET", "/api/v1/admin/audit", cookies=cookies)).json()["audit"]
    assert any(row["action"] == "Featured event: Test Event" for row in audit)


def test_club_lead_cannot_transfer_ownership(admin_db):
    cookies = session_cookie("club_lead")
    response = asyncio.run(request(
        "PATCH", "/api/v1/clubs", cookies=cookies,
        json={"clubId": "turing-club", "lead": "New Lead", "leadEmail": "lead@example.com"},
    ))
    assert response.status_code == 403


def test_superadmin_ownership_transfer_persists(admin_db, monkeypatch):
    captured = {}

    def update_club(_client, campus_id, club_id, changes):
        captured.update(changes)
        return {"id": club_id, "name": "Turing Club", "lead": changes["lead"], "lead_email": changes["lead_email"]}

    monkeypatch.setattr(clubs_router, "database", lambda: object())
    monkeypatch.setattr(clubs_router.service.repository, "update_club", update_club)
    response = asyncio.run(request(
        "PATCH", "/api/v1/clubs", cookies=session_cookie(),
        json={"clubId": "turing-club", "lead": "New Lead", "leadEmail": "lead@example.com"},
    ))
    assert response.status_code == 200, (response.text, captured)
    assert captured["lead"] == "New Lead"
    assert captured["lead_email"] == "lead@example.com"


def test_refund_rejects_demo_and_excess_amounts_before_provider_call(admin_db, monkeypatch):
    monkeypatch.setattr(payments_router, "is_configured", lambda: True)
    calls = []
    monkeypatch.setattr(payments_router, "refund_payment", lambda **kwargs: calls.append(kwargs))
    monkeypatch.setattr(payments_router, "fetch_order_payments", lambda _id: [
        {"id": "pay_1", "status": "captured", "amount": 10_000, "amount_refunded": 2_000},
        {"id": "pay_2", "status": "captured", "amount": 5_000, "amount_refunded": 0},
    ])
    cookies = session_cookie()
    demo = asyncio.run(request("POST", "/api/v1/payments/refund/pay_test_demo", cookies=cookies, json={}))
    assert demo.status_code == 400
    excess = asyncio.run(request(
        "POST", "/api/v1/payments/refund/order_real", cookies=cookies, json={"amount": 13_001},
    ))
    assert excess.status_code == 400
    assert calls == []


def test_refund_splits_amount_across_payments_and_records_audit(admin_db, monkeypatch):
    monkeypatch.setattr(payments_router, "is_configured", lambda: True)
    monkeypatch.setattr(payments_router, "fetch_order_payments", lambda _id: [
        {"id": "pay_1", "status": "captured", "amount": 10_000, "amount_refunded": 2_000},
        {"id": "pay_2", "status": "captured", "amount": 5_000, "amount_refunded": 0},
        {"id": "pay_3", "status": "failed", "amount": 5_000, "amount_refunded": 0},
    ])
    calls = []

    def refund(**kwargs):
        calls.append(kwargs)
        return {"id": f"rfnd_{len(calls)}", **kwargs}

    monkeypatch.setattr(payments_router, "refund_payment", refund)
    response = asyncio.run(request(
        "POST", "/api/v1/payments/refund/order_real", cookies=session_cookie(), json={"amount": 10_000},
    ))
    assert response.status_code == 200
    assert [(call["payment_id"], call["amount"]) for call in calls] == [("pay_1", 8_000), ("pay_2", 2_000)]
    audit = asyncio.run(request("GET", "/api/v1/admin/audit", cookies=session_cookie())).json()["audit"]
    assert any(row["category"] == "Payments" for row in audit)


def test_refund_rejects_fully_refunded_payment(admin_db, monkeypatch):
    monkeypatch.setattr(payments_router, "is_configured", lambda: True)
    monkeypatch.setattr(payments_router, "fetch_payment", lambda _id: {
        "id": "pay_real", "status": "captured", "amount": 1_000, "amount_refunded": 1_000,
    })
    response = asyncio.run(request(
        "POST", "/api/v1/payments/refund/pay_real", cookies=session_cookie(), json={},
    ))
    assert response.status_code == 409
