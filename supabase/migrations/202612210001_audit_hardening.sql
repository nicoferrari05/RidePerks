-- Fixes from the December 21, 2026 review of the whole database.
-- Every function keeps its name, arguments and result, so the server and
-- the apps already installed work the same before and after this file.

-- 1. The two tables from before the platform (the waitlist and its counter
--    setting) still had Supabase's default grants. RLS already hid their
--    rows; the server only uses the service role, so nobody else needs any
--    permission. New tables, sequences and functions start closed too.
do $$ begin
 if to_regclass('public.app_settings') is not null then
  revoke all on table public.app_settings from anon, authenticated;
 end if;
 if to_regclass('public.waitlist') is not null then
  revoke all on table public.waitlist from anon, authenticated;
 end if;
end $$;
revoke all on function public.rp_benefit_savings() from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;

-- 2. Free time (referrals, points, driver of the month) now waits for the
--    driver's row, as payments and Admin → Accesos already do. Two grants at
--    the same moment used to read the same end date, and one was lost.
create or replace function public.rp_grant_free_time(p_driver uuid, p_kind text, p_interval interval, p_reason text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare state jsonb; starts timestamptz; ends timestamptz; made uuid;
begin
 perform 1 from public.rp_profiles where id=p_driver for update;
 state:=public.rp_access_state(p_driver);
 if (state->>'lifetime')::boolean then return null; end if;
 starts:=greatest(now(),coalesce((state->>'valid_until')::timestamptz,now()));
 ends:=((starts at time zone 'America/Panama')+p_interval) at time zone 'America/Panama';
 insert into public.rp_access_grants(driver_id,kind,starts_at,ends_at,lifetime,reason,created_by)
 values(p_driver,p_kind,now(),ends,false,p_reason,null) returning id into made;
 return made;
end; $$;

-- 3. Two drivers can't invite each other to both earn a free month.
create or replace function public.rp_set_referral(p_driver uuid, p_code text)
returns void language plpgsql security definer set search_path = '' as $$
declare inviter uuid; clean text:=upper(regexp_replace(coalesce(p_code,''),'[^A-Za-z0-9]','','g'));
begin
 perform 1 from public.rp_profiles where id=p_driver and role='driver' and closed_at is null for update;
 if not found then raise exception 'Solo los conductores pueden usar un código de invitación.'; end if;
 select driver_id into inviter from public.rp_referral_codes c
  where c.code=clean and exists(select 1 from public.rp_profiles p where p.id=c.driver_id and p.role='driver' and p.closed_at is null);
 if inviter is null then raise exception 'Ese código de invitación no existe. Revísalo o déjalo vacío.'; end if;
 if inviter=p_driver then raise exception 'No puedes usar tu propio código.'; end if;
 if exists(select 1 from public.rp_referrals where referred_id=p_driver) then raise exception 'Ya registraste quién te invitó.'; end if;
 if exists(select 1 from public.rp_payment_orders where driver_id=p_driver and status='paid') then
  raise exception 'El código de invitación se agrega antes de tu primer pago.';
 end if;
 -- One at a time, so both sides of a pair can't get in at the same moment.
 perform pg_advisory_xact_lock(hashtext('rp_set_referral'));
 if exists(select 1 from public.rp_referrals where referred_id=inviter and referrer_id=p_driver) then
  raise exception 'Tú invitaste a ese conductor. No pueden invitarse entre los dos.';
 end if;
 insert into public.rp_referrals(referred_id,referrer_id) values(p_driver,inviter);
end; $$;

-- 4. Demo and team accounts (is_tester) can't be driver of the month and
--    don't get the monthly summary: their addresses don't exist, and every
--    bounce hurts the deliverability of the real emails.
create or replace function public.rp_pick_monthly_winner(p_month date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a timestamptz; b timestamptz; w record; made uuid;
begin
 if p_month is null or extract(day from p_month)<>1 then raise exception 'Mes inválido.'; end if;
 a:=p_month::timestamp at time zone 'America/Panama';
 b:=(p_month+interval '1 month')::timestamp at time zone 'America/Panama';
 if b>now() then raise exception 'El mes aún no termina.'; end if;
 perform pg_advisory_xact_lock(hashtext('rp_monthly_winner'));
 if exists(select 1 from public.rp_monthly_winners where month=p_month) then
  return (select jsonb_build_object('driver_id',driver_id,'points',points,'new',false) from public.rp_monthly_winners where month=p_month);
 end if;
 select p.driver_id,sum(p.points)::int as total,max(p.created_at) as reached into w
  from public.rp_points p join public.rp_profiles r on r.id=p.driver_id
  where p.created_at>=a and p.created_at<b and p.points>0 and p.reason in ('benefit','challenge','referral')
   and r.role='driver' and r.status='verified' and r.closed_at is null and not r.is_tester
   and coalesce((select status from public.rp_access_controls c where c.driver_id=p.driver_id),'enabled')='enabled'
  group by p.driver_id
  order by total desc,reached asc
  limit 1;
 if not found then return null; end if;
 made:=public.rp_grant_free_time(w.driver_id,'reward',interval '1 month','Conductor del mes de '||to_char(p_month,'MM/YYYY'));
 insert into public.rp_monthly_winners(month,driver_id,points,grant_id) values(p_month,w.driver_id,w.total,made);
 perform public.rp_notify(w.driver_id,'reward','¡Eres el conductor del mes!',
  'Sumaste '||w.total||' puntos el mes pasado. Te regalamos un mes de membresía.','/driver/rewards');
 return jsonb_build_object('driver_id',w.driver_id,'points',w.total,'new',true);
end; $$;

create or replace function public.rp_summary_recipients(p_month date, p_limit integer)
returns table(driver_id uuid, full_name text, email text)
language sql stable security definer set search_path = '' as $$
 select p.id,p.full_name,u.email::text
 from public.rp_profiles p join auth.users u on u.id=p.id
 where p.role='driver' and p.closed_at is null and p.summary_email and not p.is_tester
  and p.status in ('pending','verified')
  and u.email is not null
  and not exists(select 1 from public.rp_summary_emails e where e.driver_id=p.id and e.month=p_month)
  and not public.rp_has_access(p.id)
 order by p.created_at
 limit least(greatest(coalesce(p_limit,0),0),500);
$$;

-- 5. Admin → Métricas and Alertas leave out demo drivers and test
--    businesses, like the business stats and the monthly numbers already do.
--    Income stays whole: a paid order is real money whoever pays it.
create or replace function public.rp_admin_metrics()
returns jsonb language sql stable security definer set search_path = '' as $$
 with bounds as (
  select (date_trunc('month',now() at time zone 'America/Panama') at time zone 'America/Panama') as month_start,
  (date_trunc('month',(now() at time zone 'America/Panama')-interval '1 month') at time zone 'America/Panama') as prev_start,
  ((now() at time zone 'America/Panama')::date-29) as since_day
 ), drivers as (select * from public.rp_profiles where role='driver' and closed_at is null and not is_tester
 ), uses as (
  select r.redeemed_at,r.savings_amount from public.rp_redemptions r
  where r.redeemed_at>=(select least(prev_start,since_day::timestamp at time zone 'America/Panama') from bounds)
   and not exists(select 1 from public.rp_businesses t where t.id=r.business_id and t.is_test)
 ), ratings as (
  select f.rating,f.applied from public.rp_redemption_feedback f
  where f.created_at>now()-interval '90 days'
   and not exists(select 1 from public.rp_businesses t where t.id=f.business_id and t.is_test)
 )
 select jsonb_build_object(
  'drivers',(select count(*) from drivers),
  'verified',(select count(*) from drivers where status='verified'),
  'with_access',(select count(*) from drivers where status='verified' and public.rp_has_access(id)),
  'pending_verifications',(select count(*) from public.rp_verifications where status='pending'),
  'businesses',(select count(*) from public.rp_businesses where is_active and not is_test),
  'benefits',(select count(*) from public.rp_benefits b join public.rp_businesses s on s.id=b.business_id where b.is_active and s.is_active and not s.is_test),
  'open_support',(select count(*) from public.rp_support_requests where status='open'),
  'pending_reviews',(select count(*) from public.rp_benefit_revisions where status='pending')+(select count(*) from public.rp_business_changes where status='pending'),
  'revenue_month',(select coalesce(sum(amount_cents),0) from public.rp_payment_orders,bounds where status='paid' and paid_at>=month_start),
  'revenue_prev',(select coalesce(sum(amount_cents),0) from public.rp_payment_orders,bounds where status='paid' and paid_at>=prev_start and paid_at<month_start),
  'uses_month',(select count(*) from uses,bounds where redeemed_at>=month_start),
  'uses_prev',(select count(*) from uses,bounds where redeemed_at>=prev_start and redeemed_at<month_start),
  'savings_month',(select coalesce(sum(savings_amount),0) from uses,bounds where redeemed_at>=month_start),
  'signups_month',(select count(*) from drivers,bounds where created_at>=month_start),
  'rating_avg',(select round(avg(rating)::numeric,2) from ratings),
  'ratings',(select count(*) from ratings),
  'not_applied',(select count(*) from ratings where not applied),
  'signups_daily',(select coalesce(jsonb_agg(jsonb_build_object('day',d,'value',(select count(*) from drivers where (created_at at time zone 'America/Panama')::date=d)) order by d),'[]'::jsonb)
   from bounds,generate_series(since_day,(now() at time zone 'America/Panama')::date,interval '1 day') as g(x),lateral (select x::date as d) dd),
  'uses_daily',(select coalesce(jsonb_agg(jsonb_build_object('day',d,'value',(select count(*) from uses where (redeemed_at at time zone 'America/Panama')::date=d)) order by d),'[]'::jsonb)
   from bounds,generate_series(since_day,(now() at time zone 'America/Panama')::date,interval '1 day') as g(x),lateral (select x::date as d) dd)
 );
$$;

create or replace function public.rp_admin_alerts(p_days integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare since timestamptz := now()-make_interval(days=>least(greatest(coalesce(p_days,30),1),90));
begin
 return jsonb_build_object(
  'busy_days',coalesce((select jsonb_agg(x order by x.uses desc,x.day desc) from (
    select r.driver_id,p.full_name,(r.redeemed_at at time zone 'America/Panama')::date as day,
     count(*) as uses,count(distinct r.business_id) as businesses
    from public.rp_redemptions r join public.rp_profiles p on p.id=r.driver_id
    where r.redeemed_at>=since and not p.is_tester
    group by r.driver_id,p.full_name,3 having count(*)>=5
    order by 4 desc,3 desc limit 50) x),'[]'::jsonb),
  'quick_hops',coalesce((select jsonb_agg(x order by x.at desc) from (
    select h.driver_id,p.full_name,h.redeemed_at as at,h.prev_business as from_business,h.business_name as to_business,
     round(extract(epoch from h.redeemed_at-h.prev_at)/60)::integer as minutes
    from (
     select r.driver_id,r.redeemed_at,r.business_id,r.business_name,
      lag(r.business_id) over w as prev_id,lag(r.business_name) over w as prev_business,lag(r.redeemed_at) over w as prev_at
     from public.rp_redemptions r where r.redeemed_at>=since
     window w as (partition by r.driver_id order by r.redeemed_at)
    ) h join public.rp_profiles p on p.id=h.driver_id
    where h.prev_id is not null and h.prev_id<>h.business_id and h.redeemed_at-h.prev_at<interval '10 minutes' and not p.is_tester
    order by h.redeemed_at desc limit 50) x),'[]'::jsonb),
  'shared_photos',coalesce((select jsonb_agg(x order by x.last_at desc) from (
    select v.photo_sha256 as hash,count(distinct v.driver_id) as drivers,max(v.created_at) as last_at,
     jsonb_agg(distinct jsonb_build_object('id',v.driver_id,'name',p.full_name,'status',p.status)) as people
    from public.rp_verifications v join public.rp_profiles p on p.id=v.driver_id
    where v.photo_sha256 is not null and not p.is_tester
    group by v.photo_sha256 having count(distinct v.driver_id)>1
    order by 3 desc limit 50) x),'[]'::jsonb)
 );
end; $$;

-- 6. The daily job also closes benefit codes nobody used: they stayed
--    "pending" forever and kept their six characters taken. It still answers
--    how many payment orders it closed.
create or replace function public.rp_expire_stale_orders()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
 update public.rp_qr_tokens set status='expired' where status='pending' and expires_at<now()-interval '1 hour';
 update public.rp_payment_orders set status='expired' where status='pending' and created_at<now()-interval '24 hours';
 get diagnostics n = row_count;
 return n;
end; $$;

-- 7. A notice's link is a route of ours. "//other-site.com" also starts with
--    a slash, and browsers read it as another site.
alter table public.rp_announcements drop constraint if exists rp_announcements_href_check;
alter table public.rp_announcements add constraint rp_announcements_href_check
 check (href is null or href ~ '^/([A-Za-z0-9_?=&.%-][A-Za-z0-9/_?=&.%-]*)?$') not valid;
alter table public.rp_notifications drop constraint if exists rp_notifications_href_check;
alter table public.rp_notifications add constraint rp_notifications_href_check
 check (href is null or href ~ '^/([A-Za-z0-9_?=&.%-][A-Za-z0-9/_?=&.%-]*)?$') not valid;

create or replace function public.rp_send_announcement(p_admin uuid, p_title text, p_body text, p_href text, p_audience text)
returns integer language plpgsql security definer set search_path = '' as $$
declare a uuid; n integer;
begin
 if not exists(select 1 from public.rp_admin_users where user_id=p_admin and is_active) then raise exception 'Identifica tu cuenta de administrador.'; end if;
 if length(trim(coalesce(p_title,''))) not between 3 and 140 then raise exception 'Escribe un título de 3 a 140 caracteres.'; end if;
 if length(trim(coalesce(p_body,''))) not between 3 and 1000 then raise exception 'Escribe un mensaje de 3 a 1000 caracteres.'; end if;
 if p_audience not in ('drivers','businesses','all') or p_audience is null then raise exception 'Elige a quién enviarlo.'; end if;
 if p_href is not null and p_href !~ '^/([A-Za-z0-9_?=&.%-][A-Za-z0-9/_?=&.%-]*)?$' then raise exception 'El enlace debe ser una ruta de RidePerks, por ejemplo /driver/benefits.'; end if;
 insert into public.rp_announcements(title,body,href,audience,created_by) values(trim(p_title),trim(p_body),p_href,p_audience,p_admin) returning id into a;
 insert into public.rp_notifications(user_id,kind,title,body,href,announcement_id)
 select id,'announcement',trim(p_title),trim(p_body),p_href,a from public.rp_profiles
 where closed_at is null and (p_audience='all' or (p_audience='drivers' and role='driver') or (p_audience='businesses' and role='business'));
 get diagnostics n = row_count;
 update public.rp_announcements set recipients=n where id=a;
 insert into public.rp_admin_audit(action,subject_id,actor_id,detail) values('announcement.send',a,p_admin,jsonb_build_object('audience',p_audience,'recipients',n));
 return n;
end; $$;

-- 8. Indexes for what the daily job, Admin and the catalog ask by.
create index if not exists rp_redemptions_date on public.rp_redemptions(redeemed_at desc);
create index if not exists rp_redemptions_benefit on public.rp_redemptions(benefit_id);
create index if not exists rp_tokens_benefit on public.rp_qr_tokens(benefit_id);
create index if not exists rp_tokens_pending on public.rp_qr_tokens(expires_at) where status='pending';
create index if not exists rp_payment_paid on public.rp_payment_orders(paid_at desc) where status='paid';
create index if not exists rp_memberships_until on public.rp_memberships(valid_until);
create index if not exists rp_benefits_business on public.rp_benefits(business_id);

-- Same permissions as always: only the server.
revoke all on function
 public.rp_grant_free_time(uuid,text,interval,text),
 public.rp_set_referral(uuid,text),
 public.rp_pick_monthly_winner(date),
 public.rp_summary_recipients(date,integer),
 public.rp_admin_metrics(),
 public.rp_admin_alerts(integer),
 public.rp_expire_stale_orders(),
 public.rp_send_announcement(uuid,text,text,text,text)
from public, anon, authenticated;
grant execute on function
 public.rp_set_referral(uuid,text),
 public.rp_pick_monthly_winner(date),
 public.rp_summary_recipients(date,integer),
 public.rp_admin_metrics(),
 public.rp_admin_alerts(integer),
 public.rp_expire_stale_orders(),
 public.rp_send_announcement(uuid,text,text,text,text)
to service_role;
