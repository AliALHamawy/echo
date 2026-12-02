alter table public.follow_requests
  drop constraint if exists follow_requests_requester_target_key;

create unique index if not exists follow_requests_one_pending_per_pair
  on public.follow_requests (requester_id, target_id)
  where status = 'pending';