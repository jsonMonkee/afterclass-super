"""Create the first Super Admin using the configured Supabase project."""

import getpass
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.supabase import is_supabase_configured
from app.modules.admin_accounts.schemas import ProvisionAccountRequest
from app.modules.admin_accounts.service import provision_account


def main() -> None:
    if not is_supabase_configured():
        raise SystemExit("Configure SUPABASE_URL and SUPABASE_SECRET_KEY in backend/.env first.")
    username = input("Super Admin username: ").strip().lower()
    email = input("Email: ").strip().lower()
    name = input("Full name: ").strip()
    if not re.fullmatch(r"[a-z0-9_.-]{3,60}", username) or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email) or not 2 <= len(name) <= 120:
        raise SystemExit("Enter a valid username, email and full name.")
    password = getpass.getpass("Password (at least 12 characters): ")
    if not 12 <= len(password) <= 128 or password != getpass.getpass("Confirm password: "):
        raise SystemExit("Passwords must match and be 12 to 128 characters long.")
    result = provision_account(ProvisionAccountRequest(
        username=username, email=email, fullName=name, password=password,
        role="superadmin", provisionClerk=False,
    ), actor="local-bootstrap")
    print(f"Super Admin '{result['account']['username']}' created in Supabase.")


if __name__ == "__main__":
    main()
