<div align="center">

# 🍌 Afterclass Super — Campus Control Center

**Unified Super Admin, Club Leader & Dhanda Owner Portal for Amity University Kolkata**

[![Next.js](https://img.shields.io/badge/Next.js-16.4.6-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Python%203.12-009688?style=for-the-badge&logo=fastapi)](https://fastapi.tiangolo.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-38BDF8?style=for-the-badge&logo=tailwindcss)](https://tailwindcss.com/)
[![SQLite & Supabase](https://img.shields.io/badge/Database-SQLite%20%2B%20Supabase-3ECF8E?style=for-the-badge&logo=supabase)](https://supabase.com/)

</div>

---

## ✨ Overview

**Afterclass Super** is the dedicated administration, operations, and content-publishing workspace for the **Afterclass** campus ecosystem. It separates privileged management portals from the public student-facing website while keeping card previews (`MainEventCard`, `PhoneClubCard`, `DhandaCard`) 100% identical to the main portal.

### 🎯 Three Role-Gated Portals

| Portal | Route | Role | Key Capabilities |
| :--- | :--- | :--- | :--- |
| 👑 **Super Admin** | `/admin` | `superadmin` | Full platform control: approve/reject pending club events, **Manage Admin** (Club Admins & Dhanda Admins with contact details), **Social Media Hub**, Notices, Google Forms, API Keys, Razorpay Ledger, System Settings & Audit Logs. |
| 🎯 **Club Leader Portal** | `/club-portal` | `club_lead`, `superadmin` | Form-based **Push Event** (Calendar Date Picker, Start/End Alarm-Clock Time Picker, Color Swatches, 4:5 & 16:9 Image Upload, live `MainEventCard` preview), **Manage My Club** (live `PhoneClubCard` preview with color customizer), Events History & **Afterclass Profile**. |
| 🛍️ **Dhanda Owner Portal** | `/dhanda/portal` | `dhanda_vendor`, `superadmin` | **My Dhanda & 2 Images** (Circular Logo & Background Image dropzones, Explore pop-up details & clickable Website link, live `DhandaCard` preview), **Live Profile** (inline editable with green checkmarks), and **Afterclass Profile**. |

---

## 🏗️ Architecture & Key Files

```text
Afterclass-Super/
├── frontend/                         # Next.js 16 App Router (Port 3000)
│   ├── next.config.mjs               # Proxies /api/* -> FastAPI (/api/v1/*)
│   └── src/
│       ├── app/
│       │   ├── login/page.jsx        # Full-screen split login with predefined test profiles
│       │   ├── admin/page.jsx        # 👑 Super Admin Dashboard + Manage Admin + Event Approvals
│       │   ├── club-portal/page.jsx  # 🎯 Club Leader Portal (Events, Club, History, Profile)
│       │   └── dhanda/portal/page.jsx# 🛍️ Dhanda Owner Portal (2 Images, Live Profile, Profile)
│       └── components/
│           ├── MainEventCard.jsx     # Exact main-site event card with dynamic accentColor
│           ├── PhoneClubCard.jsx     # Exact main-site club card with flip & accentColor
│           ├── DhandaCard.jsx        # Exact main-site Dhanda card + compact mobile Explore modal
│           └── SocialMediaHub.jsx    # Multi-platform composer + right-side API setup drawer
├── backend/                          # FastAPI + SQLite + Supabase (Port 8100)
│   ├── app/
│   │   ├── main.py                   # FastAPI entrypoint & router registration
│   │   ├── core/
│   │   │   ├── config.py             # Pydantic settings from backend/.env
│   │   │   ├── local_db.py           # Local SQLite persistence (events, notices, socials, audit, etc.)
│   │   │   ├── security.py           # HMAC-signed session cookies & RBAC guards
│   │   │   └── audit.py              # Admin mutation audit logger
│   │   └── modules/
│   │       ├── events/router.py      # Event CRUD, pending->approved workflow, Telegram webhook
│   │       ├── socials/              # X/Twitter, Threads, LinkedIn, Reddit & Instagram integrations
│   │       ├── clubs/, dhanda/, notices/, forms/, apikeys/, payments/, uploads/, admin.py
│   └── tests/                        # Pytest integration suite (test_events, test_admin_actions, test_socials)
└── scripts/
    └── run-backend.mjs               # Cross-platform backend dev & test runner
```

---

## 🔄 Event Approval Workflow

1. **Submit (`club_lead`):** A Club Leader creates an event from `/club-portal` (`POST /api/v1/events`). It is saved in SQLite with `status = "pending"` and is hidden from the public `GET /api/v1/events` feed.
2. **Review & Approve (`superadmin`):** Super Admins view all submissions in `/admin` → **Events Management** (`GET /api/v1/events?include_pending=true`) rendered with `<MainEventCard>`.
3. **Go Live:** Clicking **Approve & Go Live** (`POST /api/v1/events/{event_id}/approve`) updates `status = "approved"`, making the event live on the public website.
4. **Telegram / Form Webhook:** External bots can also submit events via `POST /api/v1/events/webhook` using the `X-Webhook-Token` header.

---

## ⚙️ Environment Configuration

### 1. Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and configure as needed:

```env
APP_ENV=development
FRONTEND_ORIGIN=http://localhost:3000
AUTH_SESSION_SECRET=replace-with-a-long-random-secret
AFTERCLASS_ENABLE_DEMO_ACCOUNTS=true

# Optional: Event Webhook (Telegram Bot / Google Forms)
EVENTS_WEBHOOK_SECRET=
ONBOARDING_WEBHOOK_SECRET=

# Optional: Supabase & Storage (required for remote DB & file uploads)
SUPABASE_URL=
SUPABASE_SECRET_KEY=
SUPABASE_PUBLISHABLE_KEY=

# Optional: Social Media Hub Live API Credentials (runs in Test/Demo mode if omitted)
X_API_KEY=
X_API_SECRET=
X_ACCESS_TOKEN=
X_ACCESS_TOKEN_SECRET=
THREADS_ACCESS_TOKEN=
THREADS_USER_ID=
LINKEDIN_ACCESS_TOKEN=
LINKEDIN_AUTHOR_URN=
REDDIT_CLIENT_ID=
REDDIT_CLIENT_SECRET=
REDDIT_USERNAME=
REDDIT_PASSWORD=
INSTAGRAM_ACCESS_TOKEN=
INSTAGRAM_USER_ID=
```

### 2. Frontend (`frontend/.env.local`)
```env
AFTERCLASS_API_URL=http://localhost:8100
```

Set each webhook secret to a different random value of at least 32 characters before using its webhook. Generate values with `python -c "import secrets; print(secrets.token_urlsafe(48))"`. Configure the same value in the corresponding sender.

Afterclass uses its own username and password login by default. Set `NEXT_PUBLIC_ENABLE_CLERK=false` in `frontend/.env.local` and `CLERK_ENABLED=false` in `backend/.env`. Super Admin account creation stores a password hash in `portal_accounts`.

For a future Clerk rollout, set `NEXT_PUBLIC_ENABLE_CLERK=true` and `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` in the frontend and `CLERK_ENABLED=true`, `CLERK_SECRET_KEY`, `CLERK_JWKS_URL`, and `CLERK_ISSUER` in the backend. Use the JWKS URL and issuer for the same Clerk instance. Existing accounts must have the matching `clerk_user_id` in `portal_accounts`. Dhanda email verification uses Supabase Auth email delivery, so configure its SMTP settings there if needed. Payment checkout requires Razorpay credentials, including test credentials for development.

---

## 🚀 Running Locally

```powershell
# 1. Install frontend dependencies
npm install

# 2. Set up Python virtual environment & install backend dependencies
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[dev]"
cd ..

# 3. Start FastAPI backend (port 8100)
npm run backend:dev

# 4. In a second terminal, start Next.js frontend (port 3000)
npm run dev
```

---

## 🧪 Testing & Verification

```powershell
# Backend targeted suite (Events, Admin Actions, Social Hub)
cd backend
.\.venv\Scripts\python.exe -m pytest tests/test_events.py tests/test_admin_actions.py tests/test_socials.py

# Frontend production build
cd frontend
npm run build
```

---

## 🔑 Demo Login Profiles (`/login`)

| Role | Username | Password | Redirects To |
| :--- | :--- | :--- | :--- |
| 👑 **Super Admin** | `superadmin` | `wyrcan_superadmin_2026` | `/admin` |
| 🎯 **Club Leader** | `club_turing` | `password123` | `/club-portal` |
| 🛍️ **Dhanda Owner** | `vendor_ananya` | `password123` | `/dhanda/portal` |

---

## ☁️ Vercel Deployment Notes

- Set the **Root Directory** in Vercel Project Settings to **`frontend`**.
- Set **Framework Preset** to **`Next.js`**.
- Configure `AFTERCLASS_API_URL` in Vercel **Environment Variables** to point to your deployed FastAPI backend URL.
