alter table public.profiles
  alter column account_privacy set default 'public',
  alter column follow_requests set default 'direct',
  alter column country_region set default 'US';

update public.profiles
set country_region = 'US'
where country_region is null or country_region = 'United States';

update public.profiles
set
  account_privacy = coalesce(settings ->> 'accountPrivacy', account_privacy, 'public'),
  follow_requests = case settings ->> 'followRequests'
    when 'requires_approval' then 'approval'
    when 'approval' then 'approval'
    else coalesce(follow_requests, 'direct')
  end,
  country_region = coalesce(settings ->> 'country', country_region, 'US'),
  reduce_motion = case settings ->> 'reducedMotion'
    when 'true' then true
    when 'false' then false
    else coalesce(reduce_motion, false)
  end,
  compact_feed = case settings ->> 'compactFeed'
    when 'true' then true
    when 'false' then false
    else coalesce(compact_feed, false)
  end;

create table if not exists public.follow_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null,
  target_id uuid not null,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint follow_requests_requester_id_fkey foreign key (requester_id) references public.profiles(id) on delete cascade,
  constraint follow_requests_target_id_fkey foreign key (target_id) references public.profiles(id) on delete cascade,
  constraint follow_requests_requester_target_key unique (requester_id, target_id),
  check (requester_id <> target_id)
);

create index if not exists follow_requests_target_status_created_idx
  on public.follow_requests (target_id, status, created_at desc);

alter table public.follow_requests enable row level security;
revoke all on public.follow_requests from anon, public;
grant select, insert, update, delete on public.follow_requests to authenticated;

create or replace function public.can_direct_follow(target_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and (select auth.uid()) <> target_profile_id
    and exists (
      select 1
      from public.profiles
      where id = target_profile_id
        and follow_requests = 'direct'
    );
$$;

create or replace function public.can_request_follow(target_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and (select auth.uid()) <> target_profile_id
    and exists (
      select 1
      from public.profiles
      where id = target_profile_id
        and follow_requests = 'approval'
    );
$$;

revoke execute on function public.can_direct_follow(uuid) from public, anon;
revoke execute on function public.can_request_follow(uuid) from public, anon;
grant execute on function public.can_direct_follow(uuid) to authenticated;
grant execute on function public.can_request_follow(uuid) to authenticated;

drop policy if exists "Users can read involved follow requests" on public.follow_requests;
drop policy if exists "Users can send follow requests" on public.follow_requests;
drop policy if exists "Targets can respond to follow requests" on public.follow_requests;
drop policy if exists "Users can cancel follow requests" on public.follow_requests;

create policy "Users can read involved follow requests"
  on public.follow_requests for select
  to authenticated
  using (
    requester_id = (select auth.uid())
    or target_id = (select auth.uid())
  );

create policy "Users can send follow requests"
  on public.follow_requests for insert
  to authenticated
  with check (
    requester_id = (select auth.uid())
    and requester_id <> target_id
    and status = 'pending'
    and public.can_request_follow(target_id)
  );

create policy "Targets can respond to follow requests"
  on public.follow_requests for update
  to authenticated
  using (
    target_id = (select auth.uid())
    and status = 'pending'
  )
  with check (
    target_id = (select auth.uid())
    and status in ('accepted', 'declined')
  );

create policy "Users can cancel follow requests"
  on public.follow_requests for delete
  to authenticated
  using (
    (requester_id = (select auth.uid()) and status = 'pending')
    or target_id = (select auth.uid())
  );

drop policy if exists "Users can follow as themselves" on public.follows;
drop policy if exists "Users can directly follow as themselves" on public.follows;
drop policy if exists "Targets can approve pending follow requests" on public.follows;

create policy "Users can directly follow as themselves"
  on public.follows for insert
  to authenticated
  with check (
    follower_id = (select auth.uid())
    and public.can_direct_follow(following_id)
  );

create policy "Targets can approve pending follow requests"
  on public.follows for insert
  to authenticated
  with check (
    following_id = (select auth.uid())
    and exists (
      select 1
      from public.follow_requests
      where requester_id = follows.follower_id
        and target_id = (select auth.uid())
        and status = 'pending'
    )
  );

drop policy if exists "Profiles are publicly readable" on public.profiles;
drop policy if exists "Profiles are visible according to account privacy" on public.profiles;

create policy "Profiles are visible according to account privacy"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "Posts are readable by audience" on public.posts;
drop policy if exists "Posts are readable according to account and post privacy" on public.posts;

create policy "Posts are readable according to account and post privacy"
  on public.posts for select
  to authenticated
  using (
    author_id = (select auth.uid())
    or (
      visibility <> 'only_me'
      and exists (
        select 1
        from public.profiles as author_profile
        where author_profile.id = posts.author_id
          and (
            (
              author_profile.account_privacy = 'public'
              and (
                posts.visibility = 'public'
                or (
                  posts.visibility in ('followers', 'mutuals')
                  and exists (
                    select 1 from public.follows
                    where follower_id = (select auth.uid())
                      and following_id = posts.author_id
                  )
                )
                or (
                  posts.visibility = 'mutuals'
                  and exists (
                    select 1 from public.follows
                    where follower_id = posts.author_id
                      and following_id = (select auth.uid())
                  )
                )
              )
            )
            or (
              author_profile.account_privacy in ('followers_only', 'private')
              and exists (
                select 1 from public.follows
                where follower_id = (select auth.uid())
                  and following_id = posts.author_id
              )
              and (
                posts.visibility <> 'mutuals'
                or exists (
                  select 1 from public.follows
                  where follower_id = posts.author_id
                    and following_id = (select auth.uid())
                )
              )
            )
          )
      )
    )
  );

notify pgrst, 'reload schema';