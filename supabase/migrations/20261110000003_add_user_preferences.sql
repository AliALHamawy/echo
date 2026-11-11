create table if not exists public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  target_author_id uuid not null references public.profiles(id) on delete cascade,
  preference_status text not null check (preference_status in ('interested', 'not_interested')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint unique_user_target_preference unique (user_id, target_author_id),
  check (user_id <> target_author_id)
);

create index if not exists user_preferences_user_status_idx
  on public.user_preferences (user_id, preference_status, target_author_id);

create index if not exists user_preferences_target_author_id_idx
  on public.user_preferences (target_author_id);

alter table public.user_preferences enable row level security;

drop policy if exists "Users can read their author preferences" on public.user_preferences;
drop policy if exists "Users can create their author preferences" on public.user_preferences;
drop policy if exists "Users can update their author preferences" on public.user_preferences;
drop policy if exists "Users can delete their author preferences" on public.user_preferences;

create policy "Users can read their author preferences"
  on public.user_preferences for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their author preferences"
  on public.user_preferences for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their author preferences"
  on public.user_preferences for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their author preferences"
  on public.user_preferences for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.preference_suppresses_notification(
  notification_user_id uuid,
  notification_actor_id uuid
)
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (
    select 1
    from public.user_preferences
    where user_id = notification_user_id
      and target_author_id = notification_actor_id
      and preference_status = 'not_interested'
  );
$$;

create or replace function public.notify_new_follow()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.preference_suppresses_notification(new.following_id, new.follower_id) then
    insert into public.notifications (user_id, actor_id, type)
    values (new.following_id, new.follower_id, 'follow');
  end if;
  return new;
end;
$$;

create or replace function public.notify_new_like()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  post_author_id uuid;
begin
  select author_id into post_author_id from public.posts where id = new.post_id;
  if post_author_id is not null
     and post_author_id <> new.user_id
     and not public.preference_suppresses_notification(post_author_id, new.user_id) then
    insert into public.notifications (user_id, actor_id, type, post_id)
    values (post_author_id, new.user_id, 'like', new.post_id);
  end if;
  return new;
end;
$$;

create or replace function public.notify_new_comment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  post_author_id uuid;
begin
  select author_id into post_author_id from public.posts where id = new.post_id;
  if post_author_id is not null
     and not public.preference_suppresses_notification(post_author_id, new.author_id) then
    insert into public.notifications (user_id, actor_id, type, post_id)
    values (post_author_id, new.author_id, 'comment', new.post_id);
  end if;

  insert into public.notifications (user_id, actor_id, type, post_id)
  select distinct mentioned_profile.id, new.author_id, 'mention', new.post_id
  from regexp_matches(new.content, '@([A-Za-z0-9_]+)', 'g') as mention(username)
  join public.profiles as mentioned_profile
    on lower(mentioned_profile.username) = lower(mention.username)
  where mentioned_profile.id <> new.author_id
    and not public.preference_suppresses_notification(mentioned_profile.id, new.author_id);
  return new;
end;
$$;

create or replace function public.notify_new_post_mentions()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (user_id, actor_id, type, post_id)
  select distinct mentioned_profile.id, new.author_id, 'mention', new.id
  from regexp_matches(new.content, '@([A-Za-z0-9_]+)', 'g') as mention(username)
  join public.profiles as mentioned_profile
    on lower(mentioned_profile.username) = lower(mention.username)
  where mentioned_profile.id <> new.author_id
    and not public.preference_suppresses_notification(mentioned_profile.id, new.author_id);
  return new;
end;
$$;

revoke execute on function public.preference_suppresses_notification(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.notify_new_follow() from public, anon, authenticated;
revoke execute on function public.notify_new_like() from public, anon, authenticated;
revoke execute on function public.notify_new_comment() from public, anon, authenticated;
revoke execute on function public.notify_new_post_mentions() from public, anon, authenticated;

notify pgrst, 'reload schema';
