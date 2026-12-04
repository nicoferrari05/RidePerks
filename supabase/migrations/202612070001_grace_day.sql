-- One day of grace after a membership ends (issue #11, December 4, 2026).
-- Apply in production before pushing the code that uses it.
--
-- For one day after its paid time ends, the driver keeps
-- using benefits while renewing. Everything that checks access goes through
-- rp_access_state / rp_has_access, so codes, redemptions and the PIN counter
-- follow it. Paid time is unchanged: valid_until is still the real end date,
-- and a renewal during the grace day starts at the moment of payment, as any
-- renewal after the end date did before.
create or replace function public.rp_access_state(p_driver uuid) returns jsonb language sql stable security definer set search_path='' as $$
 with grants as(select * from public.rp_access_grants where driver_id=p_driver and status='active' and starts_at<=now() and (lifetime or ends_at>now())),
 facts as(select coalesce((select status from public.rp_access_controls where driver_id=p_driver),'enabled') as status,
 exists(select 1 from public.rp_settings where key='free_access' and value='true'::jsonb) as free,
 exists(select 1 from grants where lifetime) as lifetime,
 greatest((select valid_until from public.rp_memberships where driver_id=p_driver),(select max(ends_at) from grants)) as ends_at),
 graced as(select *, not free and not lifetime and ends_at<=now() and ends_at+interval '1 day'>now() as in_grace from facts)
 select jsonb_build_object('status',status,'free',free,'lifetime',lifetime,'valid_until',ends_at,
  'in_grace',status='enabled' and coalesce(in_grace,false),
  'grace_until',case when coalesce(in_grace,false) then ends_at+interval '1 day' end,
  'has_access',status='enabled' and (free or lifetime or coalesce(ends_at+interval '1 day'>now(),false))) from graced;
$$;
