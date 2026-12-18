# Developer 2 Delegation Document — Frontend Portals, Main Site Sync & UI

**Owner:** Developer 2 (Your Friend)  
**Primary Folders:** `frontend/src/app/`, `frontend/src/components/`, `frontend/src/lib/`, plus the **Main Student Portal** (`afterclass`) frontend integration  
**Shared Contract With:** Developer 1 (Backend, DB, Auth & Monitoring APIs — see `DELEGATION_DEV_1.md`)  
**Baseline Commit:** `84a16de` on `main`

---

## Git Branching & Merge Instructions (Dev 2)

1. **Create your Phase 1 branch from `main`:**
   ```bash
   git checkout main
   git pull origin main
   git checkout -b M_0.1_frontend
   ```
2. **Naming & Version Bump Rule (`M_<version>_<what-it-is-for>`):**
   - Always prefix with `M_`, followed by a bumped version (`0.1`, `0.2`, `0.3`, ...), followed by the word describing what the branch is for:
     - Phase 1: `M_0.1_frontend`
     - Phase 2: `M_0.2_monitoring-ui`
     - Phase 3: `M_0.3_clerk-socials-ui`
3. **Merging with Dev 1 (`AM_1.1`):**
   - When both Dev 1's `A_0.1_backend` and your `M_0.1_frontend` are ready, merge both branches into a combined integration branch `AM_1.1_backend-frontend` (or `AM_1.1`), test the full backend + frontend flow together, and then merge into `main`.
   - Bump the `AM_` version (`AM_1.2_...`, `AM_2.1_...`) for future combined merges.

---

## Your Core Responsibilities
You own the **user-facing experience across all portals and the main website**: wiring `afterclass-super` (`/admin`, `/club-portal`, `/dhanda/portal`, `/login`) to real backend APIs (removing all `localStorage`/hardcoded mock state), syncing the **main student portal** so approved events, clubs, notices, and Dhanda cards/banners render live, and building the Pilot Monitoring & Social Sync UIs.

> **Rule to prevent merge conflicts:** You work exclusively inside `frontend/` (and the main student portal frontend). Consume API contracts provided by Developer 1; do not alter Python files under `backend/` without coordinating.

---

## PHASE 1 — Portal Wiring & Main Website Live Sync

### 1.1 Fix Club Leader Portal (`/club-portal`) Real Sync
Currently `frontend/src/app/club-portal/page.jsx`:
- Line 138 fetches `/api/events` (approved only), so leaders don't see their pending submissions.
- Line 173 shows toast `'Event published to the main portal!'` even though `club_lead` submissions are `pending` approval.
- [ ] Switch initial events fetch to `GET /api/v1/events/mine` so Club Leaders see **Pending**, **Live**, and **Rejected** (with Super Admin feedback reason) badges on their own events.
- [ ] Update submit toast to: `"Event submitted! Waiting for Super Admin approval."`
- [ ] Ensure `Manage My Club` save (`PATCH /api/clubs`) also sends `accentColor` and `avatar` (matching `PhoneClubCard` preview) and pre-loads the club's actual saved values from `GET /api/v1/clubs` on mount instead of hardcoded `'Amity Fashion Club'` defaults.

### 1.2 Fix Dhanda Owner Portal (`/dhanda/portal`) Real Persistence
Currently `frontend/src/app/dhanda/portal/page.jsx`:
- Lines 442 & 518 only write `storefront` to `localStorage.setItem('afterclass_dhanda_storefront', ...)`.
- `handleAddGig` / `handleDeleteGig` (lines 135–150) only update local React state.
- [ ] Wire **"Save My Dhanda"** and **"Save Changes"** (`Live Profile` tab) to `PATCH /api/v1/dhanda/businesses` so business name, category, description, logo, background cover, founder, Instagram, phone/WhatsApp, email, and website persist to Supabase.
- [ ] Wire **Add / Delete Listing (Gig)** UI to `POST /api/v1/dhanda/listings` and `DELETE /api/v1/dhanda/listings/{id}`.
- [ ] Add a **Promote Storefront (Cards & Banners)** section/modal inside `/dhanda/portal` wired to `POST /api/v1/dhanda/promotions` + Razorpay Checkout modal + `POST /api/v1/dhanda/promotions/verify`, showing current active promotion expiry & tier (`Homepage Main Banner` ₹299/wk or `Category Spotlight` ₹149/wk).
- [ ] Remove hardcoded `'Campus Craft Studio'` fallback overrides when real API data loads.

### 1.3 Upgrade Super Admin Portal (`/admin`) — Zero Hardcoded Lists
Currently `frontend/src/app/admin/page.jsx`:
- `clubAdmins` and `dhandaAdmins` (lines 143–150) are hardcoded React arrays whose toggle buttons don't persist.
- Event submissions only have **Approve** and **Delete** buttons (no Edit or Reject).
- There is no real Dhanda Storefronts moderation tab.
- [ ] **Events Moderation:** Add **Edit Event** modal (`PATCH /api/v1/events/{id}`) and **Reject** button with reason modal (`POST /api/v1/events/{id}/reject`) alongside Approve & Delete.
- [ ] **Manage Admin Tab + Google Form Applications Queue:**
  - Replace hardcoded `clubAdmins` / `dhandaAdmins` with `GET /api/v1/admin/accounts`.
  - Add **Create Club / Dhanda Account** modal (calls `POST /api/v1/admin/accounts` and displays one-time generated ID/password copy card to send to the owner).
  - Add **Google Form Applications** section (`GET /api/v1/admin/onboarding`) with 1-click **"Create Account from Application"** pre-filling the modal.
  - Wire **Pause Access / Activate** button to `PATCH /api/v1/admin/accounts/{id}/status`.
- [ ] **Dhanda Storefronts & Promotions Section:**
  - Add a **Dhanda Stores** management tab/section in `/admin` (`GET /api/v1/admin/dhanda/businesses`) rendering `<DhandaCard>` previews, payment/promo badge, and **Keep Live / Pause Store** toggle + **Edit Store** + **Grant Promo** actions.

### 1.4 Sync the Main Student Portal (`afterclass`) with Live Data
- [ ] Update `frontend/src/app/clubs/page.jsx` (and main portal's home, `/events`, `/clubs`, `/dhanda`, `/notices`) to fetch live data from the shared FastAPI backend (`NEXT_PUBLIC_API_BASE_URL` / rewrites) instead of static `amityData.js` / `dhandaData.js`:
  - Events feed → `GET /api/v1/events` (approved only) rendered with `MainEventCard`.
  - Clubs directory → `GET /api/v1/clubs` rendered with `PhoneClubCard` / `DistrictClubCard`.
  - Dhanda page → `GET /api/v1/dhanda/businesses` (`DhandaCard` + Explore modal), `GET /api/v1/dhanda/listings`, and `GET /api/v1/dhanda/promotions` (Homepage Main Banner & Category Spotlights).
  - Notices page → `GET /api/v1/notices` (already wired in `notices/page.jsx`, verify main portal parity).
- [ ] Remove any stale `localStorage`-only demo overrides and add clean loading skeletons + empty states.
- [ ] Update `frontend/src/app/login/page.jsx` so quick-demo switcher buttons only appear in `development` (`NEXT_PUBLIC_ENABLE_DEMO_ACCOUNTS === 'true'`), keeping production login clean for ID/password entry.

---

## PHASE 2 — Pilot Monitoring UI & Club Leader UX Polish

### 2.1 Super Admin Pilot Monitoring Tab (`/admin`)
- [ ] Add a **Pilot & Monitoring** tab in `/admin` consuming `GET /api/v1/admin/monitoring/overview` and `GET /api/v1/admin/monitoring/logs`:
  - **Club Pilot Scorecard:** Table/cards showing each Club Leader, last login time, events submitted, pending/approved/rejected counts, and profile status.
  - **Dhanda Store Health:** Active vs paused stores, last updated, active promo countdown.
  - **Live Activity & Error Stream:** Filterable feed (Logins, Submissions, Approvals, Errors/Upload failures) with status badges.
  - **Feedback Inbox:** List of pilot bug reports submitted by Club Leaders (`GET /api/v1/admin/feedback`).

### 2.2 Club Leader Pilot Experience (`/club-portal`)
- [ ] Add a **"Report Issue / Feedback"** drawer/button inside `/club-portal` calling `POST /api/v1/feedback`.
- [ ] Add an onboarding checklist banner for first-time club leaders (1. Complete Club Card → 2. Submit First Event → 3. Track Super Admin Approval).
- [ ] Polish mobile responsiveness across `/club-portal`, `/dhanda/portal`, and `/admin` (`375px` viewport check).

---

## PHASE 3 — Clerk Login UI & Social Media Sync Automation

### 3.1 Clerk Frontend Integration
- [ ] Install `@clerk/nextjs` in `frontend/package.json` and wrap `frontend/src/app/layout.jsx` with `<ClerkProvider>`.
- [ ] Update `/login` (`frontend/src/app/login/page.jsx`) to use Clerk `<SignIn />` (hiding any public Sign-Up link since accounts are Super Admin–provisioned) and route authenticated users by `user.publicMetadata.role`:
  - `superadmin` → `/admin`
  - `club_lead` → `/club-portal`
  - `dhanda_vendor` → `/dhanda/portal`
- [ ] Update API client (`frontend/src/lib/api/client.js` and portal fetches) to attach Clerk session token (`await getToken()`) in `Authorization: Bearer <token>` headers alongside cookie credentials.

### 3.2 Social Media Hub & Approval Auto-Sync
- [ ] In `/admin` Event Review cards, add an **"Approve & Broadcast to Socials"** action that opens `SocialMediaHub` pre-filled with the approved event's title, date, location, and poster image.
- [ ] Wire **Sync Instagram Posts** button in `SocialMediaHub.jsx` / `/admin` to `POST /api/v1/socials/instagram/sync` and display live vs demo connection badges cleanly.

---

## Verification Checklist Before Merging Each Phase
1. Run `npm run build` inside `frontend/` with zero errors.
2. Verify all 3 roles (`superadmin`, `club_lead`, `dhanda_vendor`) on desktop + mobile (`375px`) with backend running on `8100`.
3. Confirm main student portal renders live updates immediately after Super Admin approves a club event or toggles a Dhanda store live/paused.
