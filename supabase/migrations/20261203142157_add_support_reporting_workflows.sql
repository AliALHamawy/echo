create table if not exists public.support_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.support_admins enable row level security;

drop policy if exists "Support admins can read their own membership"
  on public.support_admins;

create policy "Support admins can read their own membership"
  on public.support_admins
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.support_admins from anon, authenticated;
grant select on table public.support_admins to authenticated;

create table if not exists public.login_issue_reports (
  id uuid primary key default gen_random_uuid(),
  full_name text,
  username text,
  email text,
  reason text not null,
  message text not null,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  constraint login_issue_reports_identity_check
    check (
      nullif(btrim(full_name), '') is not null
      or nullif(btrim(username), '') is not null
    ),
  constraint login_issue_reports_reason_check
    check (reason in ('wrong_password', 'password_reset', 'account_locked', 'verification', 'other')),
  constraint login_issue_reports_message_check
    check (length(btrim(message)) between 10 and 3000),
  constraint login_issue_reports_status_check
    check (status in ('open', 'resolved')),
  constraint login_issue_reports_full_name_check
    check (full_name is null or length(full_name) <= 120),
  constraint login_issue_reports_username_check
    check (username is null or length(username) <= 64),
  constraint login_issue_reports_email_check
    check (email is null or length(email) <= 320)
);

create index if not exists login_issue_reports_created_at_id_idx
  on public.login_issue_reports (created_at desc, id desc);

alter table public.login_issue_reports enable row level security;

drop policy if exists "Visitors can submit login issue reports"
  on public.login_issue_reports;
drop policy if exists "Support admins can read login issue reports"
  on public.login_issue_reports;
drop policy if exists "Support admins can update login issue status"
  on public.login_issue_reports;

create policy "Visitors can submit login issue reports"
  on public.login_issue_reports
  for insert
  to anon, authenticated
  with check (status = 'open');

create policy "Support admins can read login issue reports"
  on public.login_issue_reports
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.support_admins
      where support_admins.user_id = (select auth.uid())
    )
  );

create policy "Support admins can update login issue status"
  on public.login_issue_reports
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.support_admins
      where support_admins.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.support_admins
      where support_admins.user_id = (select auth.uid())
    )
  );

revoke all on table public.login_issue_reports from anon, authenticated;
grant insert (full_name, username, email, reason, message)
  on table public.login_issue_reports to anon, authenticated;
grant select on table public.login_issue_reports to authenticated;
grant update (status) on table public.login_issue_reports to authenticated;

alter table public.reports
  add column if not exists status text not null default 'open';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'reports_status_check'
      and conrelid = 'public.reports'::regclass
  ) then
    alter table public.reports
      add constraint reports_status_check
      check (status in ('open', 'reviewed', 'resolved'));
  end if;
end;
$$;

create index if not exists reports_created_at_id_idx
  on public.reports (created_at desc, id desc);

drop policy if exists "Support admins can read reported posts" on public.posts;
create policy "Support admins can read reported posts"
  on public.posts
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.support_admins
      where support_admins.user_id = (select auth.uid())
    )
  );

drop policy if exists "Support admins can read reports" on public.reports;
drop policy if exists "Support admins can update report status" on public.reports;

create policy "Support admins can read reports"
  on public.reports
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.support_admins
      where support_admins.user_id = (select auth.uid())
    )
  );

create policy "Support admins can update report status"
  on public.reports
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.support_admins
      where support_admins.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.support_admins
      where support_admins.user_id = (select auth.uid())
    )
  );

revoke all on table public.reports from anon, authenticated;
grant insert (reporter_id, reported_post_id, reason)
  on table public.reports to authenticated;
grant select on table public.reports to authenticated;
grant update (status) on table public.reports to authenticated;

-- Grant dashboard access only to a trusted user by inserting their auth.users.id:
-- insert into public.support_admins (user_id)
-- values ('<trusted-auth-user-uuid>'::uuid);
notify pgrst, 'reload schema';