-- Live numbers for the projector's how-it-works strip.
create or replace function public.room_state() returns jsonb
language sql stable security definer set search_path = '' as $$
  with live as (
    select * from public.pixels where last_seen > now() - interval '75 seconds'
  )
  select jsonb_build_object(
    'live', (select count(*) from live),
    'zones', coalesce((select jsonb_object_agg(zone, n)
                       from (select zone, count(*) n from live group by zone) z), '{}'),
    'sync', (select jsonb_build_object(
      'n', count(err),
      'err_median', percentile_cont(0.5) within group (order by err),
      'err_p95', percentile_cont(0.95) within group (order by err),
      'before_median', percentile_cont(0.5) within group (order by first_err),
      'before_max', max(first_err),
      'offset_spread', max(clock_offset) - min(clock_offset)
    ) from live),
    'shows', (select count(*) from public.shows),
    'autoplay', (select jsonb_build_object(
      'on', autoplay,
      'next_at', case when autoplay then
        extract(epoch from coalesce(last_autoplay, now()) + make_interval(mins => autoplay_every_min)) * 1000 end)
      from private.settings where id)
  )
$$;
