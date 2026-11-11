create table if not exists public.user_mutes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  muted_user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, muted_user_id),
  check (user_id <> muted_user_id)
);

create index if not exists user_mutes_user_id_idx
  on public.user_mutes (user_id);

create index if not exists user_mutes_muted_user_id_idx
  on public.user_mutes (muted_user_id);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reported_post_id uuid not null references public.posts(id) on delete cascade,
  reason text not null check (length(btrim(reason)) > 0),
  created_at timestamptz not null default now()
);

create index if not exists reports_reported_post_id_created_at_idx
  on public.reports (reported_post_id, created_at desc);

create index if not exists reports_reporter_id_created_at_idx
  on public.reports (reporter_id, created_at desc);

alter table public.user_mutes enable row level security;
alter table public.reports enable row level security;

drop policy if exists "Users can read their mutes" on public.user_mutes;
drop policy if exists "Users can create their mutes" on public.user_mutes;
drop policy if exists "Users can delete their mutes" on public.user_mutes;
drop policy if exists "Users can submit reports" on public.reports;

create policy "Users can read their mutes"
  on public.user_mutes for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their mutes"
  on public.user_mutes for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their mutes"
  on public.user_mutes for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can submit reports"
  on public.reports for insert
  to authenticated
  with check ((select auth.uid()) = reporter_id);
