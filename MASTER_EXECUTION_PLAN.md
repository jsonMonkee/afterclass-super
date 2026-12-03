# Afterclass Super — Master Execution Plan (Phases 1, 2 & 3)

**Repository:** `afterclass-super`  
**Current Branch:** `main` (clean working tree, synced with `origin/main`)  
**Current Commit:** `84a16de` (`feat: complete Super Admin, Club Leader Portal, Dhanda Portal, event approval flow, and detailed README`)  
**Preceding Feature Commit:** `db094fb` (`feat: complete Super Admin, Club Leader Portal, Dhanda Portal, and event approval flow`)  
**Team:** 2 Developers — **Developer 1** (Backend, DB, Auth, Monitoring, APIs) & **Developer 2** (Frontend Portals, Main Website Sync, UI/UX)

---

## 0. Git Branching & Integration Workflow

Both developers work in parallel on isolated branches branched off `main` (starting from commit `84a16de`), bumping the version number on each slice and replacing the suffix with what the branch is for:

- **Developer 1 Branch Format (`A_<version>_<scope>`):**
  - Example Phase 1: `A_0.1_backend` (unified DB, admin accounts, portal sync APIs)
  - Example Phase 2: `A_0.2_monitoring` (telemetry & pilot monitoring backend)
  - Example Phase 3: `A_0.3_clerk-socials` (Clerk auth & live social media sync)
- **Developer 2 Branch Format (`M_<version>_<scope>`):**
  - Example Phase 1: `M_0.1_frontend` (portal API wiring & main website live sync)
  - Example Phase 2: `M_0.2_monitoring-ui` (pilot monitoring & feedback UI)
  - Example Phase 3: `M_0.3_clerk-socials-ui` (Clerk login & social broadcast UI)
- **Combined Integration Branch (`AM_<major>.<minor>_<scope>`):**
  - Once both `A_0.x_<scope>` and `M_0.x_<scope>` are complete for a milestone, create a fresh integration branch from `main` (e.g., `AM_1.1_backend-frontend`), merge both `A_0.1_backend` and `M_0.1_frontend` into `AM_1.1_backend-frontend`, run end-to-end tests (`pytest` + `npm run build` + live portal smoke test), and merge `AM_1.1_backend-frontend` into `main`.
  - Bump to `AM_1.2_...` / `AM_2.1_...` for subsequent combined milestones.

---

## 1. Current Codebase & Report Audit (As of Commit `84a16de`)

Before building forward, we audited `README.md`, `HANDOFF.md`, `ARCHITECTURE_PLAN.md`, `FUTURE_ROADMAP.md`, `amity-afterclass-design.md`, and the actual `frontend/` and `backend/` source code.

### What Is Already Built
1. **Three Role-Gated Portal UIs & Login (`/login`):**
   - **Super Admin** (`/admin`, role: `superadmin`): Event submissions queue (`MainEventCard`), Club management, Manage Admins tab UI, Notices + Groq AI reformat, Google Forms links, API Keys vault, Razorpay orders/refunds view, System Settings, Social Media Hub, Audit Logs.
   - **Club Leader Portal** (`/club-portal`, role: `club_lead`): Event submission form (with calendar, time picker, color swatches, image upload, live `MainEventCard` preview), Manage My Club (`PhoneClubCard` preview), Events History, Profile.
   - **Dhanda Owner Portal** (`/dhanda/portal`, role: `dhanda_vendor`): My Dhanda & 2 Images (circular logo + background cover upload, Explore pop-up details, website link, live `DhandaCard` preview), Live Profile editor, Afterclass Profile.
2. **Backend API Modules (`backend/app/modules/`):**
   - `events`: SQLite-backed CRUD + `pending` → `approved` workflow (`POST /api/v1/events/{id}/approve`) + webhook ingestion (`POST /api/v1/events/webhook`).
   - `clubs`: Supabase-backed directory & `PATCH /api/v1/clubs` ownership/profile updates.
   - `dhanda`: Supabase-backed `businesses`, `listings`, `portal`, `promotions` (Razorpay order + signature verification + launch offer), and `registrations` (OTP flow).
   - `socials`: Scaffolded multi-platform publisher (X/Twitter, Threads, LinkedIn, Reddit, Instagram) currently running in `demo` mode when API keys are absent.
   - `uploads`: Cloudinary / Supabase Storage signed uploads.
   - `payments`: Razorpay order listing, refunds, and webhook verification.

### Critical Gaps Blocking Production & Main-Portal Sync
| Area | Current State in Code | Required Fix |
| :--- | :--- | :--- |
| **Database Split (SQLite vs Supabase)** | `events`, `notices`, `forms`, `apikeys`, `socials`, `admin_audit_logs`, `event_registrations` write to local SQLite (`backend/afterclass.db`), while `clubs` and `dhanda_*` use Supabase Postgres. | Migrate `events`, `notices`, `forms`, `admin_audit_logs`, `socials`, and monitoring logs to **Supabase Postgres** so Vercel/cloud deployments and the main student portal share one source of truth. |
| **Main Portal Sync** | `frontend/src/app/page.jsx` redirects `/` → `/admin`. Main portal pages (`clubs/page.jsx`, and the public main site) still read static fixtures (`amityData.js`) or don't share multi-origin CORS/live feeds cleanly. | Configure multi-origin CORS on FastAPI, expose clean public read endpoints (approved events, active clubs, live Dhanda stores/cards/banners, notices), and wire the main student portal to fetch live data instead of static arrays. |
| **Dhanda Portal Persistence** | `frontend/src/app/dhanda/portal/page.jsx` saves storefront edits to `localStorage` only (`Save My Dhanda` / `Save Changes`), and `handleAddGig` / `handleDeleteGig` only mutate React state in memory. | Extend `dhanda_businesses` schema (`logo_url`, `category`, `description`, `instagram`, `website`, `phone`, `price_range`, `status`), add `PATCH /api/v1/dhanda/businesses` + listing CRUD wiring so Dhanda owners save directly to Supabase. |
| **Account Provisioning & Auth** | `backend/app/modules/auth/service.py` checks a hardcoded `DEMO_ACCOUNTS` dictionary (disabled in production!). `admin/page.jsx` `clubAdmins` and `dhandaAdmins` are hardcoded React state arrays. | Implement **Admin-Provisioned Accounts** (no open self-signup): applicants submit Google Form → Super Admin reviews in `/admin` → creates account (DB-backed credentials in Phase 1, migrated to **Clerk** in Phase 3) and sends ID/password to Club Leader / Dhanda Owner. |
| **Event Review Controls** | Super Admin can only **Approve** or **Delete** submitted events in `/admin`. Club Portal toast falsely says *"Event published to the main portal!"* on submit, and only fetches approved events. | Add **Reject** (with reason) and **Edit** controls on pending/live events in `/admin`; show `Pending` / `Approved` / `Rejected` badges to Club Leaders in `/club-portal`. |
| **Dhanda Moderation & Paid Promos** | No Super Admin UI in `/admin` to inspect Dhanda stores, toggle them **Live / Paused**, or approve/manage promoted cards & banners tied to payments. | Add Dhanda Storefronts & Promotions management inside `/admin` backed by Supabase (`status = active | paused`), connected to Razorpay promotion tiers and website banner/card placement. |
| **Monitoring Infrastructure** | Only basic `admin_audit_logs` in SQLite; no user activity telemetry, login tracking, error capture, or pilot health dashboard. | Build `portal_activity_logs` + error telemetry + Pilot Monitoring tab in `/admin` before inviting real club leaders in Phase 2. |

---

## 2. Target Architecture & Answers to Key Design Decisions

### A. How the 3 Portals + Main Website Sync Together
```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    MAIN STUDENT PORTAL (afterclass)                     │
│  Reads ONLY public, live, approved data:                                │
│  • Approved Club Events (MainEventCard)                                 │
│  • Active Clubs & Recruitment Status (PhoneClubCard)                    │
│  • Live Dhanda Storefronts, Cards, Profiles & Paid Banners (DhandaCard) │
│  • Official Notices                                                     │
└───────────────────────────────────▲─────────────────────────────────────┘
                                    │ HTTPS REST API (/api/v1/*)
                                    │ (Zero-cache / short revalidate)
┌───────────────────────────────────┴─────────────────────────────────────┐
│                SHARED FASTAPI BACKEND + SUPABASE POSTGRES               │
│  Single source of truth, RBAC guards, audit trail, telemetry, Razorpay  │
└──────▲────────────────────────────▲────────────────────────────▲────────┘
       │                            │                            │
┌──────┴──────────┐        ┌────────┴────────┐         ┌─────────┴────────┐
│  Super Admin    │        │  Club Portal    │         │  Dhanda Portal   │
│  /admin         │        │  /club-portal   │         │  /dhanda/portal  │
│  (superadmin)   │        │  (club_lead)    │         │  (dhanda_vendor) │
│                 │        │                 │         │                  │
│ • Approve/Edit/ │        │ • Submit Events │         │ • Post/Edit Store│
│   Delete Events │        │   (-> pending)  │         │ • Upload Logo/BG │
│ • Provision &   │        │ • Edit Club Card│         │ • Post Listings  │
│   Pause Admins  │        │ • Track Status  │         │ • Buy/Track Ads  │
│ • Monitor Usage │        │                 │         │   (Razorpay)     │
│ • Social Sync   │        │                 │         │                  │
└─────────────────┘        └─────────────────┘         └──────────────────┘
```

### B. How Clerk Fits In (Clarification)
- **What Clerk Is:** Clerk is an **authentication and user identity provider** (sign-in, password hashing, session JWTs, password resets, MFA).
- **What Clerk Is NOT:** Do **not** store business data (events, clubs, Dhanda storefronts, listings, payments) in Clerk. All application data stays in **Supabase Postgres**, linked to users via `clerk_user_id`.
- **How Admin-Created Accounts Work with Clerk (and before Clerk):**
  - Disable public self-sign-up.
  - Dhanda owners & clubs apply via **Google Form**.
  - Super Admins review applications in `/admin` → click **Create Account** → backend creates the user via **Clerk Backend API** (with `public_metadata: { role, clubId, businessId, campusId }`, username/email, and initial/temporary password or invite link) and logs the record in Supabase `portal_accounts`.
  - In **Phase 1** (to ship fast without blocking on Clerk setup), we replace hardcoded `DEMO_ACCOUNTS` with a real Supabase `portal_accounts` table (hashed passwords + roles + status `active`/`paused`) so Super Admins can already create/pause Club & Dhanda accounts immediately. In **Phase 3**, we swap the credential check to Clerk JWT verification cleanly via `clerk_user_id`.

---

## 3. Three-Phase Execution Plan

### PHASE 1 — Core Sync, Three-Portal Workflows & Live Website Connection
**Goal:** Both portals (`afterclass-super` and the main `afterclass` website) run off one shared Supabase Postgres + FastAPI backend. Club event approvals, Dhanda storefront/card/banner publishing, and Super Admin controls work end-to-end with zero mock `localStorage` hacks.

1. **Unified Database & Multi-Origin Sync**
   - Add Supabase SQL migrations for `events`, `notices`, `forms`, `admin_audit_logs`, `portal_accounts`, and `onboarding_applications`; expand `dhanda_businesses` (`logo_url`, `category`, `description`, `instagram`, `website`, `phone`, `price_range`, `status`) and `clubs` (`accent_color`, `avatar`).
   - Update FastAPI `events`, `notices`, `forms`, `audit` routers to use Supabase instead of local SQLite (`local_db.py`), keeping SQLite only as an explicit local-dev fallback if needed.
   - Update CORS in `backend/app/main.py` to support comma-separated `CORS_ALLOWED_ORIGINS` (covering both `afterclass-super` and the main student portal).

2. **Admin-Provisioned Accounts & Google Form Intake**
   - Google Form submissions (via Google Apps Script webhook → `POST /api/v1/onboarding/webhook` or manual entry in `/admin`) land in an **Applications Queue** in `/admin`.
   - Super Admin can **Create Account** for a Club Leader or Dhanda Owner (generating credentials / assigning `clubId` or `businessId`) and **Pause / Reactivate** any Club Admin or Dhanda Admin from `/admin` → **Manage Admin** (persisted to Supabase, replacing hardcoded React arrays).
   - Login (`POST /api/v1/auth/login`) authenticates against Supabase `portal_accounts` (with bcrypt/scrypt password hashes) and blocks paused accounts immediately.

3. **Club Portal → Super Admin Approval → Main Website**
   - Club Leader submits event from `/club-portal` → saved in Supabase `events` with `status = 'pending'`.
   - Club Portal displays real submission status badges (`Pending Review`, `Live`, `Rejected` + feedback note) and updates `Manage My Club` (including `accent_color` and `avatar` on `PhoneClubCard`).
   - Super Admin in `/admin` sees all submitted events, can **Approve & Go Live**, **Reject (with reason)**, **Edit** any field, **Feature**, or **Delete**.
   - Main student portal fetches `GET /api/v1/events` (approved only) and `GET /api/v1/clubs` so changes appear immediately on the website.

4. **Dhanda Portal → Live Cards, Profiles & Paid Promotions**
   - Dhanda Owner logs into `/dhanda/portal` with Super Admin–issued credentials and can freely post/edit their storefront (`PATCH /api/v1/dhanda/businesses`), upload circular logo + background cover, edit Explore pop-up details/website link, and create/delete Dhanda listings (`POST/DELETE /api/v1/dhanda/listings`).
   - Dhanda Owner can book/promote cards & banners (`Homepage Main Banner` ₹299/week, `Category Spotlight` ₹149/week) via Razorpay checkout (`POST /api/v1/dhanda/promotions`), or receive an admin-granted promo slot.
   - Super Admin in `/admin` can monitor all Dhanda stores, toggle **Live / Paused** (`status`), edit/remove inappropriate posts, and verify paid promotion status.
   - Main student portal fetches `GET /api/v1/dhanda/businesses` (live stores for `DhandaCard` + Explore modal), `GET /api/v1/dhanda/listings`, and `GET /api/v1/dhanda/promotions` (active paid banners).

**Phase 1 Exit Criteria:** Zero `localStorage`-only persistence for business/club data; a Club Leader submits an event, Super Admin edits & approves it, and it renders on the main portal; a Dhanda Owner updates their card/profile/listing and books a promo, Super Admin can pause/unpause their store, and the main portal reflects it live.

---

### PHASE 2 — Club Leader Pilot Onboarding & Monitoring Infrastructure
**Goal:** Safely onboard real Amity club leaders onto `/club-portal`, let them test real event submissions and club profile edits, and monitor every action, error, and engagement metric in real time.

1. **Monitoring & Telemetry Backend**
   - Create Supabase `portal_activity_logs` table (`id`, `user_id`, `username`, `role`, `club_id`, `business_id`, `action`, `metadata`, `status_code`, `duration_ms`, `created_at`) and `portal_error_logs` table.
   - Add FastAPI middleware / dependency helper to automatically record portal actions (logins, event submissions, approvals, rejections, club edits, Dhanda updates, upload failures, 5xx errors).
   - Expose `GET /api/v1/admin/monitoring/overview` and `GET /api/v1/admin/monitoring/activity` (Super Admin only).

2. **Super Admin Pilot Monitoring Dashboard (`/admin`)**
   - New **Pilot & Monitoring** view in `/admin` showing:
     - Active Club Leaders & Dhanda Owners (last login time, total logins, events submitted, approval rate, profile completeness).
     - Live activity feed & filterable error logs (e.g., failed image uploads, validation errors).
     - Review SLA metrics (pending queue count, oldest pending submission).
     - One-click **Pause Access** / **Reset Password** for any pilot account.

3. **Pilot Readiness & Guardrails**
   - Rate-limit login & event submission endpoints.
   - Add automated health/smoke alerts (Supabase reachability, Cloudinary/Storage upload check, API error spikes).
   - Create a 1-page Club Leader Onboarding Guide + feedback capture link inside `/club-portal` so pilot testers can report bugs directly into `/admin`.

**Phase 2 Exit Criteria:** 5–10 real club leaders onboarded with individual credentials; Super Admins can see every login, submission, profile edit, and error in `/admin` without checking server logs manually.

---

### PHASE 3 — Clerk Auth Migration, Social Media Auto-Sync & Scale-Up
**Goal:** Upgrade authentication to Clerk (ID/password + self-service password reset, still Super Admin–provisioned), activate live multi-platform Social Media Sync, and harden multi-campus / payment workflows.

1. **Clerk Authentication Integration**
   - Configure Clerk project with **Public Sign-Up Disabled** (invitation/admin-created accounts only).
   - Sync Clerk Backend API into FastAPI: when Super Admin approves a Google Form application in `/admin`, backend creates the Clerk user (`POST https://api.clerk.com/v1/users`) with `public_metadata` (`role`, `clubId`, `businessId`, `campusId`) and links `clerk_user_id` in Supabase `portal_accounts`.
   - Update `session_from_request` in `backend/app/core/security.py` to verify Clerk session JWTs (JWKS) while preserving `require_superadmin` / role guards.
   - Replace `/login` form with Clerk Sign-In component (styled to match Afterclass Arc Brutalist UI) and role-based redirects (`/admin`, `/club-portal`, `/dhanda/portal`).

2. **Live Social Media Sync (`SocialMediaHub` + Auto-Dispatch)**
   - Configure live API credentials for Instagram Graph API, Threads, X/Twitter, LinkedIn, and Reddit in production `.env` / `/admin` Settings (replacing `demo` mode).
   - Add **"Approve & Cross-Post to Socials"** option when Super Admin approves a Club Event or activates a Dhanda Promotion (using event/storefront image + Groq-formatted caption).
   - Sync live Instagram post metrics (`POST /api/v1/socials/instagram/sync` or scheduled cron) into `instagram_posts` in Supabase.

3. **Production Hardening & Growth**
   - Switch Razorpay from test keys to live keys and verify webhook idempotency in production.
   - Enable automated expiry of 7-day Dhanda promotions and renewal notifications.
   - Prepare multi-campus tenant filtering (`campus_id`) on all queries for expansion beyond Amity Kolkata (`auk`).

**Phase 3 Exit Criteria:** All Club Leaders & Dhanda Owners log in via Clerk with accounts provisioned by Super Admin; approved events & promotions can auto-publish to connected social platforms; live Razorpay payments and monitoring run cleanly in production.
