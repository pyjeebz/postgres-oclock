-- Add the sync proof to the Cron set.
create or replace function private.autoplay_set() returns jsonb
language sql immutable as $$
  select '[{"name": "wave"}, {"name": "sync"}, {"name": "pulse"}]'::jsonb
$$;
