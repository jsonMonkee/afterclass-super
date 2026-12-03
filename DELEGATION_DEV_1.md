# Developer 1 Delegation Document — Backend, Database, Auth & Infrastructure

**Owner:** Developer 1 (You)  
**Primary Folders:** `backend/`, `backend/db/migrations/`, `backend/tests/`  
**Shared Contract With:** Developer 2 (Frontend Portals & Main Portal Sync — see `DELEGATION_DEV_2.md`)  
**Baseline Commit:** `84a16de` on `main`

---

## Git Branching & Merge Instructions (Dev 1)

1. **Create your Phase 1 branch from `main`:**
   ```bash
   git checkout main
   git pull origin main
   git checkout -b A_0.1_backend
   ```
2. **Naming & Version Bump Rule (`A_<version>_<what-it-is-for>`):**
   - Always prefix with `A_`, followed by a bumped version (`0.1`, `0.2`, `0.3`, ...), followed by the word describing what the branch is for:
     - Phase 1: `A_0.1_backend`
     - Phase 2: `A_0.2_monitoring`
     - Phase 3: `A_0.3_clerk-socials`
3. **Merging with Dev 2 (`AM_1.1`):**
   - When both `A_0.1_backend` and Dev 2's `M_0.1_frontend` are ready, create/checkout the combined integration branch `AM_1.1_backend-frontend` (or `AM_1.1`), merge both `A_0.1_backend` and `M_0.1_frontend` into it, verify end-to-end backend + frontend together, and then merge into `main`.
   - Bump the `AM_` version (`AM_1.2_...`, `AM_2.1_...`) for future combined merges.

---

## Your Core Responsibilities
You own the **single source of truth**: Supabase Postgres schema & migrations, FastAPI endpoints, authentication & Super Admin account provisioning (Phase 1 DB auth → Phase 3 Clerk), Razorpay payment/promotion verification, monitoring/telemetry backend, and live Social Media API integrations.

> **Rule to prevent merge conflicts:** You work exclusively inside `backend/` (plus root `.env.example` / deployment config). Never edit `frontend/src/app/*` UI components unless coordinating a shared API contract change with Developer 2.

---

## PHASE 1 — Unified Backend, Account Provisioning & Portal Sync

### 1.1 Migrate SQLite Tables to Supabase Postgres
Currently `backend/app/core/local_db.py` stores `events`, `notices`, `forms`, `apikeys`, `socials`, `admin_audit_logs`, `event_admin_states`, and `event_registrations` in local `afterclass.db`.
- [ ] Create new forward-only migration `backend/db/migrations/202612030001_unified_portal_sync.sql`:
  - `events`: `id`, `campus_id`, `club_id`, `title`, `description`, `organizer`, `date`, `time`, `location`, `redirect_url`, `image`, `image_aspect`, `accent_color`, `badge`, `status` (`pending` | `approved` | `rejected`), `rejection_reason`, `featured`, `created_by`, `reviewed_by`, `reviewed_at`, `created_at`, `updated_at`.
  - `notices`: `id`, `campus_id`, `title`, `category`, `badge`, `date`, `time`, `excerpt`, `created_at`.
  - `forms`: `id`, `campus_id`, `title`, `category`, `google_form_url`, `responses_count`, `status`, `created_at`.
  - `admin_audit_logs`: `id`, `campus_id`, `actor`, `action`, `category`, `resource_id`, `created_at`.
  - `portal_accounts`: `id`, `campus_id`, `username` (unique), `email` (unique), `password_hash`, `role` (`superadmin` | `club_lead` | `dhanda_vendor`), `full_name`, `phone`, `instagram`, `department`, `batch`, `club_id`, `business_id`, `status` (`active` | `paused`), `clerk_user_id` (nullable for Phase 3), `last_login_at`, `created_at`.
  - `onboarding_applications`: `id`, `campus_id`, `applicant_type` (`club` | `dhanda`), `name`, `email`, `phone`, `instagram`, `club_or_business_name`, `category`, `website`, `promotion_interest`, `raw_payload` (jsonb), `status` (`pending` | `provisioned` | `rejected`), `created_at`.
  - Alter `clubs`: add `accent_color text`, `avatar text`.
  - Alter `dhanda_businesses`: add `logo_url text`, `category text`, `description text`, `instagram text`, `website text`, `phone text`, `price_range text`, `status text not null default 'active'` (`active` | `paused`).
- [ ] Update `backend/app/modules/events/router.py`, `notices/router.py`, `forms/router.py`, and `core/audit.py` to read/write Supabase Postgres instead of `local_db.py` (with explicit error if Supabase is unconfigured in production).

### 1.2 Multi-Origin CORS & Main Website Sync
- [ ] Update `backend/app/core/config.py` and `backend/app/main.py` to support `CORS_ALLOWED_ORIGINS` (comma-separated list so both `afterclass-super` and the main `afterclass` portal can call FastAPI with credentials).
- [ ] Verify public read endpoints return clean, active-only data for the main portal:
  - `GET /api/v1/events` → `status = 'approved'` only (support `?club_id=` and `?featured=true`).
  - `GET /api/v1/clubs` → active clubs with `accent_color`, `avatar`, `recruitmentStatus`, `openRoles`.
  - `GET /api/v1/dhanda/businesses` (new public endpoint) → `status = 'active'` storefronts with logo, cover image, Explore details, website, and verification badge.
  - `GET /api/v1/dhanda/listings` → active listings whose parent business `status = 'active'`.
  - `GET /api/v1/dhanda/promotions` → active paid/launch-bonus banners whose parent business `status = 'active'`.
  - `GET /api/v1/notices` → live campus notices.

### 1.3 Admin-Provisioned Auth & Google Form Intake (No Self-Signup)
- [ ] Replace `DEMO_ACCOUNTS`-only logic in `backend/app/modules/auth/service.py` with Supabase `portal_accounts` lookup + password hashing (`bcrypt` / `passlib` or `hashlib.scrypt`). Keep `DEMO_ACCOUNTS` strictly behind `AFTERCLASS_ENABLE_DEMO_ACCOUNTS=true` for local dev.
- [ ] Reject login with `403 Account paused by Super Admin` if `portal_accounts.status == 'paused'`.
- [ ] Build `backend/app/modules/admin_accounts/` (or expand `modules/admin.py`):
  - `POST /api/v1/admin/onboarding/webhook` (protected by `X-Webhook-Token` for Google Forms Apps Script) & `GET /api/v1/admin/onboarding` (`require_superadmin`).
  - `GET /api/v1/admin/accounts` — list all Club Admins & Dhanda Admins with contact details (`phone`, `email`, `instagram`, `department`, `batch`, `business_id`/`club_id`, `status`).
  - `POST /api/v1/admin/accounts` — Super Admin creates a Club Leader or Dhanda Owner account (auto-links/creates `dhanda_businesses` row for vendors or `clubs` lead assignment for club leads, returns generated/assigned login ID + temporary password once so devs can share it).
  - `PATCH /api/v1/admin/accounts/{account_id}/status` — toggle `active` ↔ `paused` (also syncs `dhanda_businesses.status` for vendors!).

### 1.4 Event Moderation & Dhanda Storefront/Promo APIs
- [ ] Extend `events/router.py`:
  - `GET /api/v1/events/mine` (for `club_lead`) — returns that club's `pending`, `approved`, and `rejected` events.
  - `POST /api/v1/events/{event_id}/reject` (`require_superadmin`) — sets `status = 'rejected'` + `rejection_reason`.
  - Ensure `PATCH /api/v1/events/{event_id}` works cleanly for Super Admin edits on any event.
- [ ] Extend `clubs/service.py` & `clubs/schemas.py` to persist `accentColor` and `avatar` on `PATCH /api/v1/clubs`.
- [ ] Extend `dhanda/businesses.py`, `dhanda/portal.py`, `dhanda/schemas.py`:
  - `PATCH /api/v1/dhanda/businesses` accepts `businessName`, `category`, `description`, `tagline`, `logoUrl`, `imageUrl`, `founder`, `phone`, `whatsapp`, `email`, `instagram`, `website`, `priceRange`.
  - `GET /api/v1/dhanda/businesses` (public) & `GET /api/v1/admin/dhanda/businesses` (`require_superadmin`, includes paused stores).
  - `PATCH /api/v1/admin/dhanda/businesses/{business_id}` (`require_superadmin`) — Super Admin can edit store details, toggle `active`/`paused`, or grant/override a promotional card/banner slot.
- [ ] Run pytest suite (`tests/test_events.py`, `tests/test_admin_actions.py`, `tests/test_api.py`) and verify all endpoints against OpenAPI `/docs`.

---

## PHASE 2 — Monitoring & Pilot Telemetry Infrastructure

### 2.1 Telemetry Database & Automatic Middleware
- [ ] Create migration `backend/db/migrations/202612150001_monitoring_telemetry.sql`:
  - `portal_activity_logs`: `id`, `user_id`, `username`, `role`, `club_id`, `business_id`, `method`, `path`, `action`, `status_code`, `duration_ms`, `metadata` (jsonb), `created_at`.
  - `portal_error_logs`: `id`, `user_id`, `role`, `path`, `error_type`, `message`, `stack_summary`, `created_at`.
  - `pilot_feedback`: `id`, `user_id`, `role`, `club_id`, `category`, `message`, `page_url`, `status`, `created_at`.
- [ ] Add FastAPI middleware + helper `record_activity(...)` to log:
  - Every login attempt (success/failure), event submission, event edit/approve/reject, club profile update, Dhanda storefront/listing save, and image upload sign.
  - Any unhandled 5xx or 4xx validation failure into `portal_error_logs`.

### 2.2 Monitoring & Feedback Endpoints
- [ ] `GET /api/v1/admin/monitoring/overview` (`require_superadmin`):
  - Per-club pilot table: last active timestamp, login count (7d), events submitted, approved vs pending vs rejected count, profile completion %.
  - Per-Dhanda vendor table: last active, listings count, active promo tier, store live/paused status.
  - System metrics: 24h error count, pending review queue count, oldest unreviewed event age.
- [ ] `GET /api/v1/admin/monitoring/logs` (`require_superadmin`) — filterable by `role`, `club_id`, `status_code`, date range.
- [ ] `POST /api/v1/feedback` (`require_session`) & `GET /api/v1/admin/feedback` (`require_superadmin`) — in-portal bug/feedback reporting for club leaders during pilot testing.
- [ ] Add basic rate limiting (e.g. `slowapi` or lightweight in-memory/Redis token bucket) on `/api/v1/auth/login` and `/api/v1/events`.

---

## PHASE 3 — Clerk Auth Migration & Live Social Media Sync

### 3.1 Clerk Identity Integration
- [ ] Add `CLERK_SECRET_KEY`, `CLERK_JWKS_URL`, `CLERK_PUBLISHABLE_KEY` to `backend/app/core/config.py` and `.env.example`.
- [ ] Configure Clerk Dashboard: **Disable public sign-up** (invite/admin-created only).
- [ ] Update `POST /api/v1/admin/accounts` to call Clerk Backend API (`POST https://api.clerk.com/v1/users`) to create the user with `public_metadata: { role, clubId, businessId, campusId }` and store `clerk_user_id` in `portal_accounts`.
- [ ] Update `PATCH /api/v1/admin/accounts/{id}/status` to also lock/ban/unban the user in Clerk (`POST /v1/users/{id}/ban` / `unban`) when paused by Super Admin.
- [ ] Update `backend/app/core/security.py` `session_from_request()` to verify Clerk Bearer JWTs via JWKS (cached) and hydrate `role`, `clubId`, `businessId` from Clerk `public_metadata` / `portal_accounts` (keeping backward compatibility during cutover).

### 3.2 Live Social Media Sync & Production Hardening
- [ ] Migrate `socials` and `social_publications` + `instagram_posts` from SQLite to Supabase Postgres.
- [ ] Add `POST /api/v1/events/{event_id}/approve-and-share` (`require_superadmin`) to optionally trigger `socials/service.py` `publish_broadcast` / `publish_instagram` right after approval.
- [ ] Implement real Instagram Graph API insights sync in `backend/app/modules/socials/providers.py` + `POST /api/v1/socials/instagram/sync`.
- [ ] Switch Razorpay to live keys, verify `/api/v1/payments/webhook` in production, and add promotion expiration cleanup query/cron.

---

## Handoff Contracts You Must Publish to Developer 2
Whenever you complete a slice, notify Developer 2 with the exact JSON shape in `/docs` (`http://localhost:8100/docs`) for:
1. `POST /api/v1/admin/accounts` & `GET /api/v1/admin/accounts`
2. `PATCH /api/v1/dhanda/businesses` & `GET /api/v1/dhanda/businesses`
3. `GET /api/v1/events/mine` & `POST /api/v1/events/{id}/reject`
4. `GET /api/v1/admin/monitoring/overview` & `POST /api/v1/feedback`
