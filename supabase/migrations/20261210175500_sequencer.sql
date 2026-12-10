-- Cron is the sequencer: every minute Postgres asks itself whether it's time
-- to play the next set. The room lights up with nobody at the laptop.
create extension if not exists pg_cron;

alter table private.settings add column last_autoplay timestamptz;

-- The set, in order. Later steps replace this function to add shows.
create or replace function private.autoplay_set() returns jsonb
language sql immutable as $$
  select '[{"name": "wave"}, {"name": "pulse"}]'::jsonb
$$;

-- Schedule a whole set back to back, 2 s apart, starting a few seconds out.
create function private.play_set() returns void
language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  lead int := 4000;
  s jsonb;
begin
  for item in select * from jsonb_array_elements(private.autoplay_set()) loop
    s := private.schedule(item->>'name', coalesce(item->'params', '{}'), lead);
    lead := lead + (s->>'duration')::int + 2000;
  end loop;
  update private.settings set last_autoplay = now() where id;
end $$;

create function private.autoplay_tick() returns void
language plpgsql security definer set search_path = '' as $$
declare st private.settings;
begin
  select * into st from private.settings where id;
  if not st.autoplay then return; end if;
  -- the stage is driving: stay out of its way
  if st.last_stage_play > now() - interval '90 seconds' then return; end if;
  if st.last_autoplay > now() - make_interval(mins => st.autoplay_every_min) + interval '10 seconds' then return; end if;
  perform private.play_set();
end $$;

select cron.schedule('autoplay', '* * * * *', 'select private.autoplay_tick()');

-- Stage controls (key-checked) and a public read of the toggle.
create function public.set_autoplay(key text, enabled boolean, every_min int default 3) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not private.stage_ok(key) then
    raise exception 'wrong stage key' using errcode = '42501';
  end if;
  update private.settings
     set autoplay = enabled, autoplay_every_min = greatest(every_min, 1),
         last_autoplay = case when enabled then last_autoplay else null end
   where id;
  return public.autoplay_status();
end $$;

create function public.autoplay_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('autoplay', autoplay, 'every_min', autoplay_every_min,
                            'last_autoplay', last_autoplay)
  from private.settings where id
$$;

-- The stage can also fire the whole set by hand.
create function public.play_set(key text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.stage_ok(key) then
    raise exception 'wrong stage key' using errcode = '42501';
  end if;
  perform private.play_set();
end $$;

grant execute on function public.set_autoplay(text, boolean, int) to anon, authenticated;
grant execute on function public.autoplay_status() to anon, authenticated;
grant execute on function public.play_set(text) to anon, authenticated;
