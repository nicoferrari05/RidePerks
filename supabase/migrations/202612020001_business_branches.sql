-- Branches: a business can have more locations besides its main address
-- (rp_businesses.address / latitude / longitude). Each branch has an
-- optional name, an address and an optional point on the map; they show in
-- Comercios, on the map and in each benefit (web and app). Set by the admin
-- in the business editor; owners see them read-only.
--
-- Also fixes rp_businesses_location_check: it was meant to require both
-- coordinates or neither, but a single coordinate passed (a comparison with
-- null is null, and a check passes on null). The app never saved half a
-- point; any such row is cleared first so the new check can be added.
--
-- Additive and idempotent. Apply before deploying the code that reads it.
begin;

update public.rp_businesses
   set latitude = null, longitude = null
 where (latitude is null) <> (longitude is null);

alter table public.rp_businesses
  drop constraint if exists rp_businesses_location_check;
alter table public.rp_businesses
  add constraint rp_businesses_location_check check (
    (latitude is null) = (longitude is null)
    and (
      latitude is null
      or (latitude between 7.0 and 9.8 and longitude between -83.2 and -77.1)
    )
  );

alter table public.rp_businesses
  add column if not exists branches jsonb not null default '[]'::jsonb;

-- Up to 10 branches: { label: text|null (<= 60), address: text (3-250),
-- latitude/longitude: both numbers inside Panama, or both null/absent }.
create or replace function public.rp_valid_branches(v jsonb)
returns boolean
language plpgsql
immutable
set search_path = public
as $$
declare
  e jsonb;
  lat jsonb;
  lng jsonb;
begin
  if v is null or jsonb_typeof(v) <> 'array' or jsonb_array_length(v) > 10 then
    return false;
  end if;
  for e in select value from jsonb_array_elements(v) loop
    if jsonb_typeof(e) <> 'object' then return false; end if;
    if jsonb_typeof(e->'address') is distinct from 'string'
       or char_length(btrim(e->>'address')) not between 3 and 250 then
      return false;
    end if;
    if coalesce(jsonb_typeof(e->'label'), 'null') not in ('string', 'null')
       or char_length(coalesce(e->>'label', '')) > 60 then
      return false;
    end if;
    lat := coalesce(e->'latitude', 'null'::jsonb);
    lng := coalesce(e->'longitude', 'null'::jsonb);
    if jsonb_typeof(lat) = 'null' and jsonb_typeof(lng) = 'null' then
      continue;
    end if;
    if jsonb_typeof(lat) <> 'number' or jsonb_typeof(lng) <> 'number' then
      return false;
    end if;
    if (lat #>> '{}')::float8 not between 7.0 and 9.8
       or (lng #>> '{}')::float8 not between -83.2 and -77.1 then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

alter table public.rp_businesses
  drop constraint if exists rp_businesses_branches_check;
alter table public.rp_businesses
  add constraint rp_businesses_branches_check check (public.rp_valid_branches(branches));

revoke all on function public.rp_valid_branches(jsonb) from public, anon, authenticated;
grant execute on function public.rp_valid_branches(jsonb) to service_role;

commit;
