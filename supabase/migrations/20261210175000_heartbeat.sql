-- Phones check in every 30 s. Only a random id, the zone and clock numbers:
-- nothing personal. (No Presence: free-plan Presence is capped at 20 msg/s.)
create table public.pixels (
  id uuid primary key,
  zone int not null,
  last_seen timestamptz not null default now(),
  err real,          -- ± ms after syncing with Postgres
  clock_offset real, -- how far the phone's own clock is from Postgres, ms
  first_err real     -- how far off the phone was before its first sync, ms
);
alter table public.pixels enable row level security;
-- No policies: only hello() writes, only room_state() reads.

create function public.hello(pid uuid, zone int, err real default null,
                             clock_offset real default null, first_err real default null)
returns void
language sql security definer set search_path = '' as $$
  insert into public.pixels (id, zone, last_seen, err, clock_offset, first_err)
  values (pid, zone, now(), err, clock_offset, first_err)
  on conflict (id) do update set
    zone = excluded.zone, last_seen = now(), err = excluded.err,
    clock_offset = excluded.clock_offset,
    first_err = coalesce(public.pixels.first_err, excluded.first_err)
$$;

-- What the projector shows: phones per zone and how well their clocks agree.
create function public.room_state() returns jsonb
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
    ) from live)
  )
$$;

grant execute on function public.hello(uuid, int, real, real, real) to anon, authenticated;
grant execute on function public.room_state() to anon, authenticated;
