-- The conductor: the stage inserts one row per show, a trigger broadcasts it,
-- and every phone works out its own colour from that one message.

create schema if not exists private;

-- The room's floor plan: zone n sits at (row, col). Row 0 is the back row.
create table public.room_tables (
  zone int primary key,
  row int not null,
  col int not null
);
alter table public.room_tables enable row level security;
create policy "anyone can read the floor plan" on public.room_tables for select using (true);

insert into public.room_tables (zone, row, col)
select z, (z - 1) / 4, (z - 1) % 4 from generate_series(1, 8) z;

-- One row of settings. The stage key is stored hashed, never in a migration.
create table private.settings (
  id boolean primary key default true check (id),
  stage_key_hash text,
  autoplay boolean not null default false,
  autoplay_every_min int not null default 3,
  last_stage_play timestamptz
);
insert into private.settings default values;

create function private.set_stage_key(key text) returns void
language sql security definer set search_path = '' as $$
  update private.settings set stage_key_hash = encode(extensions.digest(key, 'sha256'), 'hex')
$$;

create function private.stage_ok(key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(stage_key_hash = encode(extensions.digest(key, 'sha256'), 'hex'), false)
  from private.settings
$$;

-- Shows. Times are epoch milliseconds on the Postgres clock (now_ms()).
create table public.shows (
  id bigint generated always as identity primary key,
  name text not null,
  params jsonb not null default '{}',
  starts_at double precision not null,
  duration int not null,
  created_at timestamptz not null default now()
);
alter table public.shows enable row level security;
-- No policies: phones can't read or write this table directly.

create function private.show_json(s public.shows) returns jsonb
language sql immutable as $$
  select jsonb_build_object('id', s.id, 'name', s.name, 'params', s.params,
                            'starts_at', s.starts_at, 'duration', s.duration)
$$;

create function private.default_duration(name text) returns int
language sql immutable as $$
  select case name
    when 'pulse' then 5000
    when 'wave' then 6000
    when 'ripple' then 5000
    when 'countdown' then 11000
    when 'spell' then 16000
    when 'sync' then 15000
    else 5000 end
$$;

-- Internal: schedule a show (used by play() and by the Cron sequencer).
create function private.schedule(name text, params jsonb, lead_ms int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.shows;
begin
  insert into public.shows (name, params, starts_at, duration)
  values (name, coalesce(params, '{}'),
          public.now_ms() + greatest(lead_ms, 1500),  -- never "now": late phones would miss the start
          coalesce((params->>'duration')::int, private.default_duration(name)))
  returning * into s;
  return private.show_json(s);
end $$;

-- The stage's only door in.
create function public.play(key text, name text, params jsonb default '{}', lead_ms int default 3000)
returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not private.stage_ok(key) then
    raise exception 'wrong stage key' using errcode = '42501';
  end if;
  update private.settings set last_stage_play = now();
  return private.schedule(name, params, lead_ms);
end $$;

-- The trigger is the conductor: one Realtime message per show.
create function private.broadcast_show() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(private.show_json(new), 'show', 'room:stage', true);
  return new;
end $$;

create trigger shows_broadcast after insert on public.shows
for each row execute function private.broadcast_show();

-- Catch-up for phones that join late or missed a message.
create function public.upcoming_shows() returns setof jsonb
language sql stable security definer set search_path = '' as $$
  select private.show_json(s) from public.shows s
  where s.starts_at + s.duration > public.now_ms()
  order by s.starts_at
$$;

-- RLS is the lock: anyone may listen on room:stage, nobody may send.
create policy "phones listen to the stage"
on realtime.messages for select to anon, authenticated
using (realtime.topic() = 'room:stage' and extension = 'broadcast');

grant usage on schema private to postgres;
grant execute on function public.play(text, text, jsonb, int) to anon, authenticated;
grant execute on function public.upcoming_shows() to anon, authenticated;
revoke execute on function private.set_stage_key(text) from public, anon, authenticated;
