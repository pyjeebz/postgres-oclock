-- The room's clock. clock_timestamp() is the real wall clock;
-- now() would be frozen at the start of the transaction.
create or replace function public.now_ms()
returns double precision
language sql
volatile
as $$
  select extract(epoch from clock_timestamp()) * 1000
$$;

grant execute on function public.now_ms() to anon, authenticated;
