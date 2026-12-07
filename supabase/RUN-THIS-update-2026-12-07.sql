-- VVM Details: Supabase update of 2026-12-07 (Recent Jobs). Paste ALL of this into Supabase > SQL Editor > New query > Run. Safe to run twice.
-- Recent Jobs (admin > Recent Jobs): short public pages about real completed jobs.
-- Only the server (service role) reads or writes this table; the public pages read published rows through the server.
begin;
create table if not exists public.job_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  service text not null,
  town text not null,
  vehicle text,
  job_date date,
  summary text not null default '',
  photos jsonb not null default '[]'::jsonb,
  privacy_ok boolean not null default false,
  status text not null default 'draft' check (status in ('draft','published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists job_posts_published_idx on public.job_posts(status, published_at desc);
alter table public.job_posts enable row level security;
notify pgrst, 'reload schema';
commit;
