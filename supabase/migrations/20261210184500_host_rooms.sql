-- Anyone can host a room: create_room() hands back a room code and a stage key
-- (shown once, stored hashed). Each room gets its own private channel
-- room:<CODE>, its own catch-up, heartbeat counts and Cron autoplay.
-- The original room keeps its channel room:stage and its own functions.

create table public.rooms (
  code text primary key check (code ~ '^[A-Z0-9]{6}$'),
  name text not null check (length(name) between 1 and 60),
  stage_key_hash text not null,
  autoplay boolean not null default false,
  autoplay_every_min int not null default 3,
  last_stage_play timestamptz,
  last_autoplay timestamptz,
  created_at timestamptz not null default now()
);
alter table public.rooms enable row level security;
-- No policies: rooms are read through room_info(), never directly.

alter table public.shows add column room text references public.rooms (code) on delete cascade;
alter table public.pixels add column room text references public.rooms (code) on delete cascade;
create index on public.shows (room, starts_at);

-- The original room only sees its own shows and phones.
create or replace function public.upcoming_shows() returns setof jsonb
language sql stable security definer set search_path = '' as $$
  select private.show_json(s) from public.shows s
  where s.room is null and s.starts_at + s.duration > public.now_ms()
  order by s.starts_at
$$;

-- One trigger, one message per show, on the show's own room channel.
create or replace function private.broadcast_show() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(private.show_json(new), 'show',
                        case when new.room is null then 'room:stage' else 'room:' || new.room end, true);
  return new;
end $$;

create or replace function public.room_state() returns jsonb
language sql stable security definer set search_path = '' as $$
  with live as (
    select * from public.pixels where room is null and last_seen > now() - interval '75 seconds'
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
    'shows', (select count(*) from public.shows where room is null),
    'autoplay', (select jsonb_build_object(
      'on', autoplay,
      'next_at', case when autoplay then
        extract(epoch from coalesce(last_autoplay, now()) + make_interval(mins => autoplay_every_min)) * 1000 end)
      from private.settings where id)
  )
$$;

-- Phones may listen on any room channel; still nobody may send.
create policy "phones listen to their room"
on realtime.messages for select to anon, authenticated
using (realtime.topic() like 'room:%' and extension = 'broadcast');

-- Hosting -------------------------------------------------------------------

create function public.create_room(name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- no 0/O, 1/I/L
  new_code text;
  key text := encode(extensions.gen_random_bytes(6), 'hex');
  b bytea;
begin
  loop
    b := extensions.gen_random_bytes(6);
    new_code := '';
    for i in 0..5 loop
      new_code := new_code || substr(alphabet, 1 + get_byte(b, i) % length(alphabet), 1);
    end loop;
    exit when not exists (select 1 from public.rooms where code = new_code);
  end loop;
  insert into public.rooms (code, name, stage_key_hash)
  values (new_code, trim(name), encode(extensions.digest(key, 'sha256'), 'hex'));
  -- The only time the key leaves the database in plain text.
  return jsonb_build_object('code', new_code, 'name', trim(name), 'stage_key', key);
end $$;

create function private.room_key_ok(code text, key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select r.stage_key_hash = encode(extensions.digest(key, 'sha256'), 'hex')
                   from public.rooms r where r.code = room_key_ok.code), false)
$$;

create function public.room_info(code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', r.code, 'name', r.name)
  from public.rooms r where r.code = upper(room_info.code)
$$;

create function private.schedule_in(room text, name text, params jsonb, lead_ms int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.shows;
begin
  insert into public.shows (room, name, params, starts_at, duration)
  values (room, name, coalesce(params, '{}'),
          public.now_ms() + greatest(lead_ms, 1500),
          coalesce((params->>'duration')::int, private.default_duration(name)))
  returning * into s;
  return private.show_json(s);
end $$;

create function public.room_play(code text, key text, name text, params jsonb default '{}', lead_ms int default 3000)
returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not private.room_key_ok(code, key) then
    raise exception 'wrong stage key' using errcode = '42501';
  end if;
  update public.rooms set last_stage_play = now() where rooms.code = room_play.code;
  return private.schedule_in(code, name, params, lead_ms);
end $$;

create function public.room_upcoming(code text) returns setof jsonb
language sql stable security definer set search_path = '' as $$
  select private.show_json(s) from public.shows s
  where s.room = room_upcoming.code and s.starts_at + s.duration > public.now_ms()
  order by s.starts_at
$$;

create function public.room_hello(code text, pid uuid, zone int, err real default null,
                                  clock_offset real default null, first_err real default null)
returns void
language sql security definer set search_path = '' as $$
  insert into public.pixels (id, room, zone, last_seen, err, clock_offset, first_err)
  select pid, r.code, zone, now(), err, clock_offset, first_err
  from public.rooms r where r.code = room_hello.code
  on conflict (id) do update set
    room = excluded.room, zone = excluded.zone, last_seen = now(), err = excluded.err,
    clock_offset = excluded.clock_offset,
    first_err = coalesce(public.pixels.first_err, excluded.first_err)
$$;

create function public.room_room_state(code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with live as (
    select * from public.pixels p
    where p.room = room_room_state.code and p.last_seen > now() - interval '75 seconds'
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
    'shows', (select count(*) from public.shows s where s.room = room_room_state.code),
    'autoplay', (select jsonb_build_object(
      'on', r.autoplay,
      'next_at', case when r.autoplay then
        extract(epoch from coalesce(r.last_autoplay, now()) + make_interval(mins => r.autoplay_every_min)) * 1000 end)
      from public.rooms r where r.code = room_room_state.code)
  )
$$;

-- Autoplay per room ---------------------------------------------------------

create function private.room_play_set(code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  lead int := 4000;
  s jsonb;
begin
  for item in select * from jsonb_array_elements(private.autoplay_set()) loop
    s := private.schedule_in(code, item->>'name', coalesce(item->'params', '{}'), lead);
    lead := lead + (s->>'duration')::int + 2000;
  end loop;
  update public.rooms set last_autoplay = now() where rooms.code = room_play_set.code;
end $$;

create function public.room_play_full_set(code text, key text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.room_key_ok(code, key) then
    raise exception 'wrong stage key' using errcode = '42501';
  end if;
  perform private.room_play_set(code);
end $$;

create function public.room_set_autoplay(code text, key text, enabled boolean, every_min int default 3)
returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not private.room_key_ok(code, key) then
    raise exception 'wrong stage key' using errcode = '42501';
  end if;
  update public.rooms
     set autoplay = enabled, autoplay_every_min = greatest(every_min, 1),
         last_autoplay = case when enabled then last_autoplay else null end
   where rooms.code = room_set_autoplay.code;
  return public.room_autoplay_status(code);
end $$;

create function public.room_autoplay_status(code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('autoplay', r.autoplay, 'every_min', r.autoplay_every_min,
                            'last_autoplay', r.last_autoplay)
  from public.rooms r where r.code = room_autoplay_status.code
$$;

-- One Cron job walks every hosted room that has autoplay on.
create function private.rooms_autoplay_tick() returns void
language plpgsql security definer set search_path = '' as $$
declare r public.rooms;
begin
  for r in select * from public.rooms where autoplay loop
    continue when r.last_stage_play > now() - interval '90 seconds';
    continue when r.last_autoplay > now() - make_interval(mins => r.autoplay_every_min) + interval '10 seconds';
    perform private.room_play_set(r.code);
  end loop;
end $$;

select cron.schedule('rooms-autoplay', '* * * * *', 'select private.rooms_autoplay_tick()');

grant execute on function public.create_room(text) to anon, authenticated;
grant execute on function public.room_info(text) to anon, authenticated;
grant execute on function public.room_play(text, text, text, jsonb, int) to anon, authenticated;
grant execute on function public.room_upcoming(text) to anon, authenticated;
grant execute on function public.room_hello(text, uuid, int, real, real, real) to anon, authenticated;
grant execute on function public.room_room_state(text) to anon, authenticated;
grant execute on function public.room_play_full_set(text, text) to anon, authenticated;
grant execute on function public.room_set_autoplay(text, text, boolean, int) to anon, authenticated;
grant execute on function public.room_autoplay_status(text) to anon, authenticated;
