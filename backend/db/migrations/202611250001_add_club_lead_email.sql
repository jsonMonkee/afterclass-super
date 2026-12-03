alter table public.clubs
  add column if not exists lead_email text;

create index if not exists clubs_lead_email_idx on public.clubs(lower(lead_email));
