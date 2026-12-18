import sqlite3
import os
from datetime import datetime
from pathlib import Path

DB_PATH = Path(os.environ.get("AFTERCLASS_SQLITE_PATH") or Path(__file__).resolve().parents[2] / "afterclass.db")


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def _ensure_column(conn: sqlite3.Connection, table: str, column: str, definition: str) -> None:
    try:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")
    except sqlite3.OperationalError:
        pass


def init_db():
    conn = get_db()
    with conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS notices (
                id TEXT PRIMARY KEY,
                campus_id TEXT NOT NULL DEFAULT 'auk',
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                badge TEXT NOT NULL,
                date TEXT NOT NULL,
                time TEXT NOT NULL,
                excerpt TEXT NOT NULL,
                pinned INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        _ensure_column(conn, "notices", "campus_id", "TEXT NOT NULL DEFAULT 'auk'")
        _ensure_column(conn, "notices", "pinned", "INTEGER NOT NULL DEFAULT 0")

        conn.execute("""
            CREATE TABLE IF NOT EXISTS forms (
                id TEXT PRIMARY KEY,
                campus_id TEXT NOT NULL DEFAULT 'auk',
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                google_form_url TEXT NOT NULL,
                responses_count INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'Active',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        _ensure_column(conn, "forms", "campus_id", "TEXT NOT NULL DEFAULT 'auk'")

        conn.execute("""
            CREATE TABLE IF NOT EXISTS socials (
                platform TEXT PRIMARY KEY,
                handle TEXT NOT NULL,
                followers TEXT NOT NULL,
                engagement TEXT,
                status TEXT NOT NULL,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS api_keys (
                id TEXT PRIMARY KEY,
                label TEXT NOT NULL,
                key_value TEXT NOT NULL,
                category TEXT DEFAULT 'General',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS instagram_posts (
                id TEXT PRIMARY KEY,
                caption TEXT,
                media_url TEXT,
                permalink TEXT,
                date_posted TEXT,
                views INTEGER DEFAULT 0,
                likes INTEGER DEFAULT 0,
                comments INTEGER DEFAULT 0,
                shares INTEGER DEFAULT 0,
                synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS social_publications (
                id TEXT PRIMARY KEY,
                client_request_id TEXT NOT NULL UNIQUE,
                platform TEXT NOT NULL,
                content TEXT NOT NULL,
                media_url TEXT,
                subreddit TEXT,
                title TEXT,
                mode TEXT NOT NULL,
                status TEXT NOT NULL,
                remote_id TEXT,
                permalink TEXT,
                error TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_social_publications_created
            ON social_publications(created_at DESC)
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS admin_audit_logs (
                id TEXT PRIMARY KEY,
                campus_id TEXT NOT NULL DEFAULT 'auk',
                actor TEXT NOT NULL,
                action TEXT NOT NULL,
                category TEXT NOT NULL,
                resource_id TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        _ensure_column(conn, "admin_audit_logs", "campus_id", "TEXT NOT NULL DEFAULT 'auk'")

        conn.execute("""
            CREATE TABLE IF NOT EXISTS event_admin_states (
                event_id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                featured INTEGER NOT NULL DEFAULT 0,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS event_registrations (
                id TEXT PRIMARY KEY,
                event_id TEXT NOT NULL,
                student_name TEXT NOT NULL,
                student_email TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'confirmed',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(event_id, student_email)
            )
        """)
        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_admin_audit_created
            ON admin_audit_logs(created_at DESC)
        """)
        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_event_registrations_event
            ON event_registrations(event_id, created_at)
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS events (
                id TEXT PRIMARY KEY,
                campus_id TEXT NOT NULL DEFAULT 'auk',
                title TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                organizer TEXT NOT NULL,
                club_id TEXT,
                date TEXT NOT NULL,
                time TEXT NOT NULL,
                location TEXT NOT NULL,
                redirect_url TEXT DEFAULT '',
                image TEXT DEFAULT '',
                image_aspect TEXT NOT NULL DEFAULT '16:9',
                accent_color TEXT NOT NULL DEFAULT '#E11D48',
                badge TEXT NOT NULL DEFAULT 'CAMPUS EVENT',
                status TEXT NOT NULL DEFAULT 'pending',
                rejection_reason TEXT,
                featured INTEGER NOT NULL DEFAULT 0,
                created_by TEXT DEFAULT '',
                reviewed_by TEXT,
                reviewed_at TIMESTAMP,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        _ensure_column(conn, "events", "campus_id", "TEXT NOT NULL DEFAULT 'auk'")
        _ensure_column(conn, "events", "status", "TEXT NOT NULL DEFAULT 'approved'")
        _ensure_column(conn, "events", "image_aspect", "TEXT NOT NULL DEFAULT '16:9'")
        _ensure_column(conn, "events", "rejection_reason", "TEXT")
        _ensure_column(conn, "events", "featured", "INTEGER NOT NULL DEFAULT 0")
        _ensure_column(conn, "events", "reviewed_by", "TEXT")
        _ensure_column(conn, "events", "reviewed_at", "TIMESTAMP")
        _ensure_column(conn, "events", "updated_at", "TIMESTAMP")

        conn.execute("""
            CREATE TABLE IF NOT EXISTS portal_accounts (
                id TEXT PRIMARY KEY,
                campus_id TEXT NOT NULL DEFAULT 'auk',
                username TEXT NOT NULL UNIQUE,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL,
                full_name TEXT NOT NULL,
                phone TEXT,
                instagram TEXT,
                department TEXT,
                batch TEXT,
                club_id TEXT,
                business_id TEXT,
                status TEXT NOT NULL DEFAULT 'active',
                clerk_user_id TEXT UNIQUE,
                last_login_at TIMESTAMP,
                created_by TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_portal_accounts_role
            ON portal_accounts(role, status)
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS onboarding_applications (
                id TEXT PRIMARY KEY,
                campus_id TEXT NOT NULL DEFAULT 'auk',
                applicant_type TEXT NOT NULL,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                phone TEXT,
                instagram TEXT,
                department TEXT,
                batch TEXT,
                club_or_business_name TEXT NOT NULL,
                category TEXT,
                website TEXT,
                promotion_interest TEXT,
                notes TEXT,
                raw_payload TEXT NOT NULL DEFAULT '{}',
                status TEXT NOT NULL DEFAULT 'pending',
                reviewed_by TEXT,
                reviewed_at TIMESTAMP,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS portal_activity_logs (
                id TEXT PRIMARY KEY,
                campus_id TEXT NOT NULL DEFAULT 'auk',
                user_id TEXT,
                username TEXT,
                role TEXT,
                club_id TEXT,
                business_id TEXT,
                method TEXT NOT NULL,
                path TEXT NOT NULL,
                action TEXT NOT NULL,
                status_code INTEGER NOT NULL,
                duration_ms INTEGER NOT NULL DEFAULT 0,
                metadata TEXT NOT NULL DEFAULT '{}',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_portal_activity_created
            ON portal_activity_logs(created_at DESC)
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS portal_error_logs (
                id TEXT PRIMARY KEY,
                campus_id TEXT NOT NULL DEFAULT 'auk',
                user_id TEXT,
                username TEXT,
                role TEXT,
                method TEXT NOT NULL,
                path TEXT NOT NULL,
                status_code INTEGER NOT NULL,
                error_type TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_portal_error_created
            ON portal_error_logs(created_at DESC)
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS pilot_feedback (
                id TEXT PRIMARY KEY,
                campus_id TEXT NOT NULL DEFAULT 'auk',
                user_id TEXT,
                username TEXT NOT NULL,
                role TEXT NOT NULL,
                club_id TEXT,
                business_id TEXT,
                category TEXT NOT NULL DEFAULT 'bug',
                message TEXT NOT NULL,
                page_url TEXT,
                status TEXT NOT NULL DEFAULT 'open',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        cur = conn.execute("SELECT COUNT(*) FROM socials")
        if cur.fetchone()[0] == 0:
            conn.executemany("""
                INSERT INTO socials (platform, handle, followers, engagement, status)
                VALUES (?, ?, ?, ?, ?)
            """, [
                ("instagram", "Not configured", "0", "0.0%", "unconnected"),
                ("threads", "Not configured", "0", "0.0%", "unconnected"),
                ("twitter", "Not configured", "0", "0.0%", "unconnected"),
                ("linkedin", "Not configured", "0", "0.0%", "unconnected"),
                ("reddit", "Not configured", "0", "0.0%", "unconnected"),
            ])
        conn.execute("""
            INSERT OR IGNORE INTO socials (platform, handle, followers, engagement, status)
            VALUES ('reddit', 'Not configured', '0', '0.0%', 'unconnected')
        """)

        cur_n = conn.execute("SELECT COUNT(*) FROM notices")
        if cur_n.fetchone()[0] == 0:
            conn.execute("""
                INSERT INTO notices (id, title, category, badge, date, time, excerpt)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                "notice-1",
                "Afterclass SuperAdmin Portal Live Across Amity Campuses",
                "Urgent Alert",
                "LIVE",
                datetime.now().strftime("%b %d, %Y"),
                "10:00 AM",
                "Official student administrative and notice broadcast system is operational. Broadcasts posted from the SuperAdmin dashboard reflect instantly on the public website.",
            ))
    conn.close()


init_db()
