create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create index if not exists user_blocks_blocked_id_idx
  on public.user_blocks (blocked_id);

create table if not exists public.conversation_clears (
  user_id uuid not null references public.profiles(id) on delete cascade,
  peer_id uuid not null references public.profiles(id) on delete cascade,
  cleared_at timestamptz not null default now(),
  primary key (user_id, peer_id),
  check (user_id <> peer_id)
);

create table if not exists public.message_hidden_for (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  hidden_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

create index if not exists message_hidden_for_user_id_idx
  on public.message_hidden_for (user_id, message_id);

alter table public.user_blocks enable row level security;
alter table public.conversation_clears enable row level security;
alter table public.message_hidden_for enable row level security;

revoke all on public.user_blocks from anon, authenticated;
revoke all on public.conversation_clears from anon, authenticated;
revoke all on public.message_hidden_for from anon, authenticated;
grant select, insert, delete on public.user_blocks to authenticated;
grant select, insert, update on public.conversation_clears to authenticated;
grant select, insert on public.message_hidden_for to authenticated;
revoke delete on public.messages from anon;
grant delete on public.messages to authenticated;
revoke update on public.messages from anon, authenticated;
grant update (read) on public.messages to authenticated;

drop policy if exists "Users can read involved block relationships" on public.user_blocks;
drop policy if exists "Users can block accounts as themselves" on public.user_blocks;
drop policy if exists "Users can remove their own blocks" on public.user_blocks;
drop policy if exists "Users can send messages" on public.messages;
drop policy if exists "Recipients can mark messages read" on public.messages;
drop policy if exists "Senders can unsend messages" on public.messages;
drop policy if exists "Users can read their conversation clears" on public.conversation_clears;
drop policy if exists "Users can create their conversation clears" on public.conversation_clears;
drop policy if exists "Users can update their conversation clears" on public.conversation_clears;
drop policy if exists "Users can read their hidden messages" on public.message_hidden_for;
drop policy if exists "Users can hide received messages" on public.message_hidden_for;

create policy "Users can read involved block relationships"
  on public.user_blocks for select
  to authenticated
  using ((select auth.uid()) = blocker_id or (select auth.uid()) = blocked_id);

create policy "Users can block accounts as themselves"
  on public.user_blocks for insert
  to authenticated
  with check (
    (select auth.uid()) = blocker_id
    and blocker_id <> blocked_id
  );

create policy "Users can remove their own blocks"
  on public.user_blocks for delete
  to authenticated
  using ((select auth.uid()) = blocker_id);

create policy "Users can send messages"
  on public.messages for insert
  to authenticated
  with check (
    (select auth.uid()) = sender
    and not exists (
      select 1
      from public.user_blocks
      where (blocker_id = sender and blocked_id = recipient)
         or (blocker_id = recipient and blocked_id = sender)
    )
  );

create policy "Recipients can mark messages read"
  on public.messages for update
  to authenticated
  using ((select auth.uid()) = recipient)
  with check ((select auth.uid()) = recipient);

create policy "Senders can unsend messages"
  on public.messages for delete
  to authenticated
  using ((select auth.uid()) = sender);

create policy "Users can read their conversation clears"
  on public.conversation_clears for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their conversation clears"
  on public.conversation_clears for insert
  to authenticated
  with check ((select auth.uid()) = user_id and user_id <> peer_id);

create policy "Users can update their conversation clears"
  on public.conversation_clears for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and user_id <> peer_id);

create policy "Users can read their hidden messages"
  on public.message_hidden_for for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can hide received messages"
  on public.message_hidden_for for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.messages
      where id = message_id
        and recipient = (select auth.uid())
    )
  );

do $$
declare
  table_name text;
begin
  foreach table_name in array array['user_blocks', 'conversation_clears', 'message_hidden_for']
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = table_name
    ) then
      execute format('alter publication supabase_realtime add table public.%I', table_name);
    end if;
  end loop;
end
$$;

alter table public.user_blocks replica identity full;
alter table public.conversation_clears replica identity full;
alter table public.message_hidden_for replica identity full;

notify pgrst, 'reload schema';