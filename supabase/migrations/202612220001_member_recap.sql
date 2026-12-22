-- Personal monthly recap for members ("Tu diciembre", December 22, 2026):
-- during days 1-7 of each month the daily cron emails each member their own
-- numbers of the month before. It shares everything with the summary for
-- drivers without membership (202612030002): the daily limit, the
-- rp_summary_emails row that marks a driver as emailed for a month, and the
-- "resumen mensual" switch. A driver has access or doesn't, and one row per
-- month covers both emails, so nobody gets the two.
--
-- Additive and idempotent. The code works before it's applied: until then
-- the recap is skipped and the other email goes out as always.
begin;

-- The next members to email for a month, with their numbers. Same people
-- rules as rp_summary_recipients (open account, not a demo or team one, wants
-- the summary, has an email, not emailed for that month yet), but with access
-- today and at least one use that month: without uses there's nothing to tell.
-- Test businesses don't count, as in rp_monthly_stats.
create or replace function public.rp_recap_recipients(p_month date, p_limit integer)
returns table(driver_id uuid, full_name text, email text, uses integer, saved numeric, favorite text)
language sql stable security definer set search_path = '' as $$
 with win as (
  select (p_month::timestamp at time zone 'America/Panama') as a,
         ((p_month+interval '1 month')::timestamp at time zone 'America/Panama') as b
 ), used as (
  select r.driver_id as who,r.business_id as shop,r.business_name as shop_name,r.savings_amount as amount,r.redeemed_at as at
  from public.rp_redemptions r,win where r.redeemed_at>=win.a and r.redeemed_at<win.b
   and not exists(select 1 from public.rp_businesses t where t.id=r.business_id and t.is_test)
 ), people as (
  select p.id,p.full_name as name,u.email::text as address,p.created_at
  from public.rp_profiles p join auth.users u on u.id=p.id
  where p.role='driver' and p.closed_at is null and p.summary_email and not p.is_tester
   and p.status in ('pending','verified')
   and u.email is not null
   and exists(select 1 from used where used.who=p.id)
   and not exists(select 1 from public.rp_summary_emails e where e.driver_id=p.id and e.month=p_month)
   and public.rp_has_access(p.id)
  order by p.created_at
  limit least(greatest(coalesce(p_limit,0),0),500)
 )
 select people.id,people.name,people.address,
  (select count(*)::integer from used where used.who=people.id),
  (select coalesce(sum(used.amount),0) from used where used.who=people.id),
  -- Most used; a tie goes to where they saved more, then to the latest.
  (select (array_agg(used.shop_name order by used.at desc))[1] from used where used.who=people.id
   group by used.shop order by count(*) desc,coalesce(sum(used.amount),0) desc,max(used.at) desc limit 1)
 from people
 order by people.created_at;
$$;

revoke all on function public.rp_recap_recipients(date,integer) from public,anon,authenticated;
grant execute on function public.rp_recap_recipients(date,integer) to service_role;

commit;
