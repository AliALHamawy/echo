alter table public.posts
  add column if not exists is_pinned boolean not null default false;

create unique index if not exists posts_single_pinned_post_per_author_idx
  on public.posts (author_id)
  where is_pinned;

create or replace function public.enforce_creator_post_pin()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_pinned and (
    auth.uid() is distinct from new.author_id
    or not exists (
      select 1
      from public.profiles
      where id = new.author_id
        and username = 'ali_alhamawy'
    )
  ) then
    raise exception 'Only ali_alhamawy can pin their own posts.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists posts_enforce_creator_pin on public.posts;
create trigger posts_enforce_creator_pin
  before insert or update of is_pinned on public.posts
  for each row
  execute function public.enforce_creator_post_pin();

create or replace function public.set_creator_pinned_post(
  p_post_id uuid,
  p_is_pinned boolean
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null or not exists (
    select 1
    from public.profiles
    where id = current_user_id
      and username = 'ali_alhamawy'
  ) then
    raise exception 'Only ali_alhamawy can pin posts.'
      using errcode = '42501';
  end if;

  if p_is_pinned then
    update public.posts
    set is_pinned = false
    where author_id = current_user_id
      and is_pinned
      and id <> p_post_id;
  end if;

  update public.posts
  set is_pinned = p_is_pinned
  where id = p_post_id
    and author_id = current_user_id;

  if not found then
    raise exception 'Post not found or not owned by the current user.'
      using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.set_creator_pinned_post(uuid, boolean) from public, anon;
grant execute on function public.set_creator_pinned_post(uuid, boolean) to authenticated;