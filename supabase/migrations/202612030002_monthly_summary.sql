-- Monthly summary for drivers without membership (decided December 2,
-- 2026): one email a month with what members saved the month before, so
-- they see what they're missing. Sent by the daily cron during the first
-- days of each month, a few dozen a day (Resend's free plan allows 100
-- emails a day in total). Each email has a link to stop receiving it.
--
-- Additive and idempotent. Apply before deploying the code that reads it.
begin;

alter table public.rp_profiles
  add column if not exists summary_email boolean not null default true;

-- Who already got the summary of a month (one per driver and month).
create table if not exists public.rp_summary_emails(
 driver_id uuid not null references public.rp_profiles(id) on delete cascade,
 month date not null check (extract(day from month) = 1),
 sent_at timestamptz not null default now(),
 primary key (driver_id, month)
);
alter table public.rp_summary_emails enable row level security;
revoke all on public.rp_summary_emails from public,anon,authenticated;
grant all on public.rp_summary_emails to service_role;

-- What members did in a month (its first day, Panama time).
create or replace function public.rp_monthly_stats(p_month date)
returns jsonb language sql stable security definer set search_path='' as $$
 with win as (
  select (p_month::timestamp at time zone 'America/Panama') as a,
         ((p_month+interval '1 month')::timestamp at time zone 'America/Panama') as b
 ), uses as (
  select r.* from public.rp_redemptions r,win where r.redeemed_at>=win.a and r.redeemed_at<win.b
 )
 select jsonb_build_object(
  'uses',(select count(*) from uses),
  'drivers',(select count(distinct driver_id) from uses),
  'saved',(select coalesce(sum(savings_amount),0) from uses),
  'benefits',(select count(*) from public.rp_benefits b join public.rp_businesses s on s.id=b.business_id
    where b.is_active and s.is_active and coalesce(b.admin_paused,false)=false),
  'businesses',(select count(*) from public.rp_businesses where is_active),
  'top',coalesce((select jsonb_agg(t) from (
    select u.benefit_title as title,u.business_name as business,count(*) as uses
    from uses u group by u.benefit_title,u.business_name order by count(*) desc,u.benefit_title limit 3) t),'[]'::jsonb)
 );
$$;

-- The next drivers to email for a month: drivers without access today who
-- didn't opt out and weren't emailed for that month yet.
create or replace function public.rp_summary_recipients(p_month date,p_limit integer)
returns table(driver_id uuid,full_name text,email text)
language sql stable security definer set search_path='' as $$
 select p.id,p.full_name,u.email::text
 from public.rp_profiles p join auth.users u on u.id=p.id
 where p.role='driver' and p.closed_at is null and p.summary_email
  and p.status in ('pending','verified')
  and u.email is not null
  and not exists(select 1 from public.rp_summary_emails e where e.driver_id=p.id and e.month=p_month)
  and not public.rp_has_access(p.id)
 order by p.created_at
 limit least(greatest(coalesce(p_limit,0),0),500);
$$;

revoke all on function public.rp_monthly_stats(date),public.rp_summary_recipients(date,integer) from public,anon,authenticated;
grant execute on function public.rp_monthly_stats(date),public.rp_summary_recipients(date,integer) to service_role;

commit;
