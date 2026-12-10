-- Ripple and countdown join the Cron set.
create or replace function private.autoplay_set() returns jsonb
language sql immutable as $$
  select '[{"name": "wave"}, {"name": "sync"}, {"name": "ripple"}, {"name": "countdown"}]'::jsonb
$$;
