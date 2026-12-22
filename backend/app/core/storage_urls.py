from __future__ import annotations

import logging
import re
import time
from threading import Lock
from urllib.parse import unquote, urlparse

from supabase import Client

from app.core.config import get_settings

logger = logging.getLogger("afterclass.storage_urls")

_STORAGE_PATH_RE = re.compile(
    r"^/storage/v1/object/(?:public|sign|authenticated)/([^/]+)/(.+)$"
)
_SIGNED_URL_CACHE: dict[tuple[str, str], tuple[str, float]] = {}
_CACHE_LOCK = Lock()
_CACHE_TTL_BUFFER_SECONDS = 300


def parse_supabase_storage_ref(
    value: str | None,
    default_bucket: str = "afterclass-images",
    supabase_url: str | None = None,
) -> tuple[str, str] | None:
    if not value or not isinstance(value, str):
        return None
    raw = value.strip()
    if not raw or raw.startswith("data:"):
        return None

    if raw.startswith("storage://"):
        rest = raw[len("storage://"):].lstrip("/")
        if "/" in rest:
            bucket, path = rest.split("/", 1)
            return (bucket, unquote(path)) if bucket and path else None
        return None

    if raw.startswith(("http://", "https://")):
        parsed = urlparse(raw)
        host = (parsed.hostname or "").lower()
        configured_host = (urlparse(supabase_url).hostname or "").lower() if supabase_url else ""
        is_supabase_host = (
            (configured_host and host == configured_host)
            or host.endswith(".supabase.co")
            or host.endswith(".supabase.in")
        )
        if not is_supabase_host:
            return None
        match = _STORAGE_PATH_RE.match(parsed.path)
        if not match:
            return None
        bucket, path = match.group(1), unquote(match.group(2)).lstrip("/")
        return (bucket, path) if bucket and path else None

    if raw.startswith("/storage/v1/object/"):
        path_only = raw.split("?", 1)[0]
        match = _STORAGE_PATH_RE.match(path_only)
        if not match:
            return None
        bucket, path = match.group(1), unquote(match.group(2)).lstrip("/")
        return (bucket, path) if bucket and path else None

    # Local static frontend assets (e.g. /images/login-mobile-bg.jpg)
    if raw.startswith("/") or " " in raw:
        return None

    # Bare relative storage path (e.g. "dhanda/biz-1/logo.png" or "afterclass-images/dhanda/logo.png")
    cleaned = raw.lstrip("/")
    if cleaned.startswith(f"{default_bucket}/"):
        return default_bucket, unquote(cleaned[len(default_bucket) + 1:])
    return default_bucket, unquote(cleaned)


def _cached_signed_url(bucket: str, path: str) -> str | None:
    now = time.monotonic()
    with _CACHE_LOCK:
        entry = _SIGNED_URL_CACHE.get((bucket, path))
        if entry and entry[1] > now:
            return entry[0]
        if entry:
            _SIGNED_URL_CACHE.pop((bucket, path), None)
    return None


def _store_signed_url(bucket: str, path: str, url: str, expires_in: int) -> None:
    ttl = max(30, expires_in - _CACHE_TTL_BUFFER_SECONDS)
    with _CACHE_LOCK:
        _SIGNED_URL_CACHE[(bucket, path)] = (url, time.monotonic() + ttl)


def _fallback_public_url(client: Client, bucket: str, path: str, supabase_url: str | None) -> str:
    try:
        public_url = client.storage.from_(bucket).get_public_url(path)
        if isinstance(public_url, str) and public_url:
            return public_url.rstrip("?")
    except Exception:
        pass
    if supabase_url:
        base = supabase_url.rstrip("/")
        return f"{base}/storage/v1/object/public/{bucket}/{path}"
    return path


def resolve_storage_urls(
    client: Client | None,
    values: list[str | None],
    expires_in: int = 3600,
) -> dict[str, str]:
    settings = get_settings()
    default_bucket = settings.supabase_storage_bucket or "afterclass-images"
    supabase_url = settings.supabase_url

    parsed_map: dict[str, tuple[str, str]] = {}
    by_bucket: dict[str, list[str]] = {}
    resolved: dict[str, str] = {}

    for value in values:
        if not value or not isinstance(value, str):
            continue
        ref = parse_supabase_storage_ref(value, default_bucket=default_bucket, supabase_url=supabase_url)
        if ref is None:
            continue
        parsed_map[value] = ref
        bucket, path = ref
        cached = _cached_signed_url(bucket, path)
        if cached:
            resolved[value] = cached
            continue
        paths = by_bucket.setdefault(bucket, [])
        if path not in paths:
            paths.append(path)

    if client is not None:
        for bucket, paths in by_bucket.items():
            signed_by_path: dict[str, str] = {}
            try:
                storage = client.storage.from_(bucket)
                batch = storage.create_signed_urls(paths, expires_in)
                if isinstance(batch, list):
                    for item in batch:
                        if not isinstance(item, dict):
                            continue
                        item_path = (item.get("path") or "").lstrip("/")
                        signed = item.get("signedURL") or item.get("signedUrl")
                        if item_path and signed and not item.get("error"):
                            signed_by_path[item_path] = signed
                            _store_signed_url(bucket, item_path, signed, expires_in)
            except Exception as exc:
                logger.debug("Batch signed URL resolution failed for bucket %s: %s", bucket, exc)

            for raw, (bkt, path) in parsed_map.items():
                if bkt != bucket or raw in resolved:
                    continue
                norm_path = path.lstrip("/")
                if norm_path in signed_by_path:
                    resolved[raw] = signed_by_path[norm_path]
                else:
                    resolved[raw] = _fallback_public_url(client, bucket, path, supabase_url)

    for raw, (bucket, path) in parsed_map.items():
        if raw not in resolved:
            if raw.startswith(("http://", "https://")):
                resolved[raw] = raw
            elif supabase_url:
                resolved[raw] = f"{supabase_url.rstrip('/')}/storage/v1/object/public/{bucket}/{path}"

    return resolved


def resolve_rows_images(
    client: Client | None,
    rows: list[dict],
    fields: tuple[str, ...],
) -> list[dict]:
    if not rows:
        return rows
    values: list[str | None] = []
    for row in rows:
        for field in fields:
            val = row.get(field)
            if isinstance(val, str) and val.strip():
                values.append(val)
    if not values:
        return rows
    resolved = resolve_storage_urls(client, values)
    if not resolved:
        return rows
    updated_rows: list[dict] = []
    for row in rows:
        copy = dict(row)
        for field in fields:
            val = copy.get(field)
            if isinstance(val, str) and val in resolved:
                copy[field] = resolved[val]
        updated_rows.append(copy)
    return updated_rows


def resolve_single_url(client: Client | None, value: str | None) -> str | None:
    if not value or not isinstance(value, str):
        return value
    resolved = resolve_storage_urls(client, [value])
    return resolved.get(value, value)
