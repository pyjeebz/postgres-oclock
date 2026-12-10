-- Supabase rejects UPDATE without WHERE on API calls; settings has one row (id = true).
create or replace function private.set_stage_key(key text) returns void
language sql security definer set search_path = '' as $$
  update private.settings set stage_key_hash = encode(extensions.digest(key, 'sha256'), 'hex') where id
$$;

create or replace function public.play(key text, name text, params jsonb default '{}', lead_ms int default 3000)
returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not private.stage_ok(key) then
    raise exception 'wrong stage key' using errcode = '42501';
  end if;
  update private.settings set last_stage_play = now() where id;
  return private.schedule(name, params, lead_ms);
end $$;
