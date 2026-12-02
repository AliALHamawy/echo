alter table public.profiles
  add column if not exists account_privacy text default 'public' check (account_privacy in ('public', 'followers_only', 'private')),
  add column if not exists follow_requests text default 'direct' check (follow_requests in ('direct', 'approval')),
  add column if not exists country_region text default 'United States',
  add column if not exists reduce_motion boolean default false,
  add column if not exists compact_feed boolean default false,
  add column if not exists allow_messages boolean default true,
  add column if not exists allow_mentions boolean default true,
  add column if not exists allow_comments boolean default true,
  add column if not exists allow_interactions boolean default true;

notify pgrst, 'reload schema';
