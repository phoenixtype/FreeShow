-- The Free plan pauses a project after a week without enough user queries, and a church library is quiet
-- between Sundays. .github/workflows/supabase-keep-alive.yml calls this as anon a few times a day.
-- It reads no table, so anon still sees no data.
create or replace function public.keep_alive()
returns timestamptz
language sql
stable
security invoker
set search_path = ''
as $$
    select now()
$$;

revoke execute on function public.keep_alive() from public, authenticated;
grant execute on function public.keep_alive() to anon;
