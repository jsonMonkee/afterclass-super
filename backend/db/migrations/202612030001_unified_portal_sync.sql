-- Phase 1 Unified Portal Sync Migration
-- Consolidates events, notices, forms, audit logs, admin-provisioned accounts,
-- Google Form onboarding applications, and extended club/Dhanda fields in Supabase Postgres.

create table if not exists public.events (
  id text primary key,
  campus_id text not null default 'auk' references public.campuses(id),
  club_id text,
  title text not null,
  description text not null default '',
  organizer text not null,
  date text not null,
  time text not null,
  location text not null,
  redirect_url text default '',
  image text default '',
  image_aspect text not null default '16:9',
  accent_color text not null default '#E11D48',
  badge text not null default 'CAMPUS EVENT',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  featured boolean not null default false,
  created_by text default '',
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists events_campus_status_idx
  on public.events (campus_id, status, created_at desc);

create table if not exists public.notices (
  id text primary key,
  campus_id text not null default 'auk' references public.campuses(id),
  title text not null,
  category text not null,
  badge text not null,
  date text not null,
  time text not null,
  excerpt text not null,
  pinned boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notices_campus_created_idx
  on public.notices (campus_id, created_at desc);

create table if not exists public.forms (
  id text primary key,
  campus_id text not null default 'auk' references public.campuses(id),
  title text not null,
  category text not null,
  google_form_url text not null,
  responses_count integer not null default 0,
  status text not null default 'Active',
  created_at timestamptz not null default now()
);

create table if not exists public.admin_audit_logs (
  id text primary key,
  campus_id text not null default 'auk',
  actor text not null,
  action text not null,
  category text not null,
  resource_id text,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_logs_created_idx
  on public.admin_audit_logs (created_at desc);

create table if not exists public.portal_accounts (
  id text primary key,
  campus_id text not null default 'auk' references public.campuses(id),
  username text not null unique check (username = lower(username)),
  email text not null unique check (email = lower(email)),
  password_hash text not null,
  role text not null check (role in ('superadmin', 'club_lead', 'dhanda_vendor')),
  full_name text not null,
  phone text,
  instagram text,
  department text,
  batch text,
  club_id text,
  business_id uuid,
  status text not null default 'active' check (status in ('active', 'paused')),
  clerk_user_id text unique,
  last_login_at timestamptz,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists portal_accounts_role_status_idx
  on public.portal_accounts (campus_id, role, status);

create table if not exists public.onboarding_applications (
  id text primary key,
  campus_id text not null default 'auk' references public.campuses(id),
  applicant_type text not null check (applicant_type in ('club', 'dhanda')),
  name text not null,
  email text not null check (email = lower(email)),
  phone text,
  instagram text,
  department text,
  batch text,
  club_or_business_name text not null,
  category text,
  website text,
  promotion_interest text,
  notes text,
  raw_payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'provisioned', 'rejected')),
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists onboarding_applications_status_idx
  on public.onboarding_applications (campus_id, status, created_at desc);

alter table public.clubs
  add column if not exists accent_color text default '#E11D48',
  add column if not exists avatar text default '⚡';

alter table public.dhanda_businesses
  add column if not exists logo_url text,
  add column if not exists category text default 'Student Venture',
  add column if not exists description text,
  add column if not exists instagram text,
  add column if not exists website text,
  add column if not exists phone text,
  add column if not exists price_range text,
  add column if not exists status text not null default 'active' check (status in ('active', 'paused'));

create table if not exists public.socials (
  platform text primary key,
  handle text not null,
  followers text not null,
  engagement text,
  status text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.social_publications (
  id text primary key,
  client_request_id text not null unique,
  platform text not null,
  content text not null,
  media_url text,
  subreddit text,
  title text,
  mode text not null,
  status text not null,
  remote_id text,
  permalink text,
  error text,
  created_at timestamptz not null default now()
);
create index if not exists social_publications_created_idx
  on public.social_publications (created_at desc);

alter table public.events enable row level security;
alter table public.notices enable row level security;
alter table public.forms enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.portal_accounts enable row level security;
alter table public.onboarding_applications enable row level security;
alter table public.socials enable row level security;
alter table public.social_publications enable row level security;
