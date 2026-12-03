import logging
from uuid import uuid4

from app.core.local_db import get_db

logger = logging.getLogger("afterclass.audit")


def record_audit(*, actor: str, action: str, category: str, resource_id: str | None = None) -> None:
    try:
        conn = get_db()
        try:
            with conn:
                conn.execute(
                    "INSERT INTO admin_audit_logs (id, actor, action, category, resource_id) VALUES (?, ?, ?, ?, ?)",
                    (uuid4().hex, actor, action[:500], category[:80], resource_id),
                )
        finally:
            conn.close()
    except Exception:
        logger.exception("Admin mutation succeeded but its audit entry could not be saved.")
