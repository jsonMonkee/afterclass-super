-- Phase 2 Pilot Monitoring & Telemetry Migration
-- Stores structured portal usage logs, API/upload error telemetry, and pilot feedback.

create table if not exists public.portal_activity_logs (
  id text primary key,
  campus_id text not null default 'auk' references public.campuses(id),
  user_id text,
  username text,
  role text,
  club_id text,
  business_id text,
  method text not null,
  path text not null,
  action text not null,
  status_code integer not null,
  duration_ms integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists portal_activity_logs_created_idx
  on public.portal_activity_logs (created_at desc);
create index if not exists portal_activity_logs_club_idx
  on public.portal_activity_logs (club_id, created_at desc);

create table if not exists public.portal_error_logs (
  id text primary key,
  campus_id text not null default 'auk' references public.campuses(id),
  user_id text,
  username text,
  role text,
  method text not null,
  path text not null,
  status_code integer not null,
  error_type text not null,
  message text not null,
  created_at timestamptz not null default now()
);
create index if not exists portal_error_logs_created_idx
  on public.portal_error_logs (created_at desc);

create table if not exists public.pilot_feedback (
  id text primary key,
  campus_id text not null default 'auk' references public.campuses(id),
  user_id text,
  username text not null,
  role text not null,
  club_id text,
  business_id text,
  category text not null default 'bug' check (category in ('bug', 'ux', 'feature', 'access')),
  message text not null,
  page_url text,
  status text not null default 'open' check (status in ('open', 'acknowledged', 'resolved')),
  created_at timestamptz not null default now()
);
create index if not exists pilot_feedback_status_idx
  on public.pilot_feedback (status, created_at desc);

alter table public.portal_activity_logs enable row level security;
alter table public.portal_error_logs enable row level security;
alter table public.pilot_feedback enable row level security;
