-- Test businesses (the "[PRUEBA]" ones) stay out of the drivers' catalog
-- before the store launch (decided December 3, 2026), without pausing them:
-- a test business keeps working for its own owner, staff and PIN.
--
--  * rp_businesses.is_test: set by the admin with a switch on the business
--    (no name matching, which would break on a rename).
--  * rp_profiles.is_tester: drivers who still see test businesses (the team
--    and the App Store / Google Play review accounts).
--
-- The catalog loaders (getBenefits, directoryData) filter on these; the
-- monthly summary leaves test businesses out of its numbers.
--
-- Additive and idempotent. Apply before deploying the code that reads it.
begin;

alter table public.rp_businesses
  add column if not exists is_test boolean not null default false;
alter table public.rp_profiles
  add column if not exists is_tester boolean not null default false;

create or replace function public.rp_monthly_stats(p_month date)
returns jsonb language sql stable security definer set search_path='' as $$
 with win as (
  select (p_month::timestamp at time zone 'America/Panama') as a,
         ((p_month+interval '1 month')::timestamp at time zone 'America/Panama') as b
 ), uses as (
  select r.* from public.rp_redemptions r,win where r.redeemed_at>=win.a and r.redeemed_at<win.b
   and not exists(select 1 from public.rp_businesses t where t.id=r.business_id and t.is_test)
 )
 select jsonb_build_object(
  'uses',(select count(*) from uses),
  'drivers',(select count(distinct driver_id) from uses),
  'saved',(select coalesce(sum(savings_amount),0) from uses),
  'benefits',(select count(*) from public.rp_benefits b join public.rp_businesses s on s.id=b.business_id
    where b.is_active and s.is_active and not s.is_test and coalesce(b.admin_paused,false)=false),
  'businesses',(select count(*) from public.rp_businesses where is_active and not is_test),
  'top',coalesce((select jsonb_agg(t) from (
    select u.benefit_title as title,u.business_name as business,count(*) as uses
    from uses u group by u.benefit_title,u.business_name order by count(*) desc,u.benefit_title limit 3) t),'[]'::jsonb)
 );
$$;
revoke all on function public.rp_monthly_stats(date) from public,anon,authenticated;
grant execute on function public.rp_monthly_stats(date) to service_role;

commit;
