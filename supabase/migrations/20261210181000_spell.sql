-- Spell it joins the Cron set: the room spells SUPABASE before the countdown.
create or replace function private.autoplay_set() returns jsonb
language sql immutable as $$
  select '[{"name": "wave"}, {"name": "sync"}, {"name": "ripple"},
           {"name": "spell", "params": {"word": "supabase"}}, {"name": "countdown"}]'::jsonb
$$;
