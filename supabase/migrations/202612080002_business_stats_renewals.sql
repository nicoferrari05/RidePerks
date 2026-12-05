-- Business stats, second version (code review, December 5, 2026). Replaces
-- rp_admin_business_stats from 202612080001; nothing else changes.
--
-- 1. Renewals now follow the driver's real end of access. Free time added
--    after a payment (a referral month, days bought with points, an admin
--    grant) moves that end later, and rp_apply_payment starts the next paid
--    period there, so a driver who paid on time after free days was counted
--    as lost. A paid period now ends when its free time ends too; it counts
--    once it ended at least 7 days ago (or the driver already paid again),
--    and it renewed if the driver's next payment came before that end plus
--    7 days. Drivers with a lifetime grant never come due.
-- 2. Faster: the next payment comes from a window function instead of
--    comparing every paid order with every other one, and each table is read
--    once and grouped by month.
--
-- Additive and idempotent. Apply in production before deploying the code.
begin;

create or replace function public.rp_admin_business_stats(p_months integer default 6)
returns jsonb language sql stable security definer set search_path='' as $$
 with n as (
  select least(greatest(coalesce(p_months,6),1),24) as months,
   date_trunc('month',now() at time zone 'America/Panama') as this_month
 ), bounds as (
  select (n.this_month-make_interval(months=>g))::date as month
  from n,generate_series(0,n.months-1) as g
 ), paid as (
  select o.driver_id,o.plan,o.amount_cents,o.paid_at,o.period_end,
   (o.paid_at at time zone 'America/Panama')::date as paid_day,
   lead(o.paid_at) over w as next_paid_at,
   row_number() over w as nth
  from public.rp_payment_orders o
  where o.status='paid' and o.paid_at is not null
  window w as (partition by o.driver_id order by o.paid_at,o.id)
 ), ended as (
  -- Free time that started after this payment and before the next one
  -- (or now) extends this period's end.
  select p.plan,p.next_paid_at,
   greatest(p.period_end,coalesce((
    select max(g.ends_at) from public.rp_access_grants g
    where g.driver_id=p.driver_id and g.status='active' and not g.lifetime
     and g.starts_at>=p.paid_at and g.starts_at<coalesce(p.next_paid_at,now())
   ),p.period_end)) as ends_at,
   exists(
    select 1 from public.rp_access_grants g
    where g.driver_id=p.driver_id and g.status='active' and g.lifetime
     and g.starts_at<coalesce(p.next_paid_at,now())
   ) as lifetime
  from paid p where p.period_end is not null
 ), due as (
  select plan,(ends_at at time zone 'America/Panama')::date as end_day,
   coalesce(next_paid_at<ends_at+interval '7 days',false) as renewed
  from ended
  where not lifetime and (next_paid_at is not null or ends_at+interval '7 days'<=now())
 ), uses as (
  select r.savings_amount,r.purchase_amount,r.driver_id,
   (r.redeemed_at at time zone 'America/Panama')::date as day
  from public.rp_redemptions r
  where not exists(select 1 from public.rp_businesses t where t.id=r.business_id and t.is_test)
 ), m_pay as (
  select date_trunc('month',paid_day)::date as month,sum(amount_cents) as revenue_cents,count(*) as payments,
   count(*) filter (where nth=1) as new_paying
  from paid group by 1
 ), m_exp as (
  select date_trunc('month',spent_on)::date as month,sum(amount_cents) as expenses_cents,
   coalesce(sum(amount_cents) filter (where category='marketing'),0) as marketing_cents
  from public.rp_expenses group by 1
 ), m_use as (
  select date_trunc('month',day)::date as month,count(*) as uses,coalesce(sum(savings_amount),0) as savings,
   coalesce(sum(purchase_amount),0) as sales,count(purchase_amount) as sales_uses
  from uses group by 1
 ), m_due as (
  select date_trunc('month',end_day)::date as month,
   count(*) filter (where plan='monthly') as due_monthly,
   count(*) filter (where plan='monthly' and renewed) as renewed_monthly,
   count(*) filter (where plan='annual') as due_annual,
   count(*) filter (where plan='annual' and renewed) as renewed_annual
  from due group by 1
 )
 select jsonb_build_object(
  'months',(select coalesce(jsonb_agg(jsonb_build_object(
    'month',to_char(b.month,'YYYY-MM'),
    'revenue_cents',coalesce(p.revenue_cents,0),
    'payments',coalesce(p.payments,0),
    'expenses_cents',coalesce(e.expenses_cents,0),
    'marketing_cents',coalesce(e.marketing_cents,0),
    'new_paying',coalesce(p.new_paying,0),
    'uses',coalesce(u.uses,0),
    'savings',coalesce(u.savings,0),
    'sales',coalesce(u.sales,0),
    'sales_uses',coalesce(u.sales_uses,0),
    'due_monthly',coalesce(d.due_monthly,0),
    'renewed_monthly',coalesce(d.renewed_monthly,0),
    'due_annual',coalesce(d.due_annual,0),
    'renewed_annual',coalesce(d.renewed_annual,0)
   ) order by b.month desc),'[]'::jsonb)
   from bounds b
   left join m_pay p on p.month=b.month
   left join m_exp e on e.month=b.month
   left join m_use u on u.month=b.month
   left join m_due d on d.month=b.month),
  'savings_total',(select coalesce(sum(savings_amount),0) from uses),
  'savers',(select count(distinct driver_id) from uses where coalesce(savings_amount,0)>0),
  'sales_total',(select coalesce(sum(purchase_amount),0) from uses),
  'sales_uses_total',(select count(purchase_amount) from uses),
  'uses_total',(select count(*) from uses)
 );
$$;

revoke all on function public.rp_admin_business_stats(integer) from public,anon,authenticated;
grant execute on function public.rp_admin_business_stats(integer) to service_role;

commit;
