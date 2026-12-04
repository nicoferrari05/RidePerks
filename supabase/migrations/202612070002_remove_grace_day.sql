-- No grace day after all (issue #11, decided December 4, 2026). Apply in
-- production as soon as possible: until then, 202612070001 keeps giving one
-- day of access after a membership ends.
--
-- Restores rp_access_state exactly as 202609110002_access_and_review.sql
-- defined it: access ends the moment paid time (or a grant) ends.
create or replace function public.rp_access_state(p_driver uuid) returns jsonb language sql stable security definer set search_path='' as $$
 with grants as(select * from public.rp_access_grants where driver_id=p_driver and status='active' and starts_at<=now() and (lifetime or ends_at>now())),
 facts as(select coalesce((select status from public.rp_access_controls where driver_id=p_driver),'enabled') as status,
 exists(select 1 from public.rp_settings where key='free_access' and value='true'::jsonb) as free,
 exists(select 1 from grants where lifetime) as lifetime,
 greatest((select valid_until from public.rp_memberships where driver_id=p_driver),(select max(ends_at) from grants)) as ends_at)
 select jsonb_build_object('status',status,'free',free,'lifetime',lifetime,'valid_until',ends_at,'has_access',status='enabled' and (free or lifetime or coalesce(ends_at>now(),false))) from facts;
$$;
