do $$
declare
  table_name text;
begin
  foreach table_name in array array['posts', 'messages', 'comments', 'likes', 'post_interactions']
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

alter table public.posts replica identity full;
alter table public.messages replica identity full;
alter table public.comments replica identity full;
alter table public.likes replica identity full;
alter table public.post_interactions replica identity full;
