"""Keep tests away from developer databases and external services."""

import os
from tempfile import TemporaryDirectory
from pathlib import Path

import pytest

# local_db initializes on import. Redirect it before importing application modules.
_sandbox = TemporaryDirectory(prefix="afterclass-pytest-")
os.environ["AFTERCLASS_SQLITE_PATH"] = str(Path(_sandbox.name) / "bootstrap.db")

from app.core import local_db
from app.core.config import Settings, get_settings
from app.core.rate_limit import login_limiter, webhook_limiter


@pytest.fixture(autouse=True)
def isolated_test_settings(tmp_path, monkeypatch):
    get_settings.cache_clear()
    settings = get_settings()
    for name, field in Settings.model_fields.items():
        monkeypatch.setattr(settings, name, field.get_default())
    settings.app_env = "development"
    settings.afterclass_enable_demo_accounts = True
    settings.auth_session_secret = "afterclass-pytest-session-secret-32-characters"
    settings.events_webhook_secret = "afterclass-pytest-events-webhook-secret"
    settings.onboarding_webhook_secret = "afterclass-pytest-onboarding-webhook-secret"
    monkeypatch.setattr(local_db, "DB_PATH", tmp_path / "test.db")
    local_db.init_db()
    login_limiter._buckets.clear()
    webhook_limiter._buckets.clear()
    yield settings
    get_settings.cache_clear()


def pytest_sessionfinish(session, exitstatus):
    _sandbox.cleanup()
