import logging
from uuid import uuid4

from app.core.local_db import get_db
from app.core.supabase import optional_supabase_client

logger = logging.getLogger("afterclass.audit")


def record_audit(*, actor: str, action: str, category: str, resource_id: str | None = None) -> None:
    entry = {
        "id": uuid4().hex,
        "actor": actor,
        "action": action[:500],
        "category": category[:80],
        "resource_id": resource_id,
    }
    try:
        sb = optional_supabase_client()
        if sb is not None:
            sb.table("admin_audit_logs").insert({"campus_id": "auk", **entry}).execute()
            return

        conn = get_db()
        try:
            with conn:
                conn.execute(
                    "INSERT INTO admin_audit_logs (id, actor, action, category, resource_id) VALUES (?, ?, ?, ?, ?)",
                    (entry["id"], entry["actor"], entry["action"], entry["category"], entry["resource_id"]),
                )
        finally:
            conn.close()
    except Exception:
        logger.exception("Admin mutation succeeded but its audit entry could not be saved.")
