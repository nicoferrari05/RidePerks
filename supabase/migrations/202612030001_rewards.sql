-- RidePerks Rewards: referrals, points, challenges and the driver of the
-- month (decided December 2, 2026). Web and app read it through
-- lib/platform/rewards.ts.
--
--  * Referrals: each driver has a code. A new driver can enter one when
--    signing up (or later, before their first payment). When the invited
--    driver's first payment is confirmed, the one who invited them gets one
--    month free (an access grant) and points.
--  * Points: earned for using benefits (up to 3 a day), paying the
--    membership, referring and completing challenges. Redeemed for free
--    days of membership.
--  * Challenges: set by RidePerks with dates, a goal and points.
--  * Driver of the month: whoever earned the most activity points in the
--    month (uses, challenges, referrals; payments don't count, so an annual
--    payment can't win it) gets one month free. Their name shows only if
--    they opted in, as first name and last initial.
--
-- Rewards never block what earned them: if awarding fails, the use or the
-- payment still goes through and the error is written to rp_admin_audit.
--
-- Additive and idempotent. Apply before deploying the code that reads it.
begin;

-- ---------- Columns ----------

alter table public.rp_profiles
  add column if not exists show_in_ranking boolean not null default false;

-- System grants (referrals and rewards) have no admin behind them.
alter table public.rp_access_grants alter column created_by drop not null;
alter table public.rp_access_grants drop constraint if exists rp_access_grants_kind_check;
alter table public.rp_access_grants
  add constraint rp_access_grants_kind_check
  check (kind in ('trial','courtesy','extension','lifetime','referral','reward'));
alter table public.rp_access_grants drop constraint if exists rp_access_grants_creator_check;
alter table public.rp_access_grants
  add constraint rp_access_grants_creator_check
  check (created_by is not null or kind in ('referral','reward'));

alter table public.rp_notifications drop constraint if exists rp_notifications_kind_check;
alter table public.rp_notifications
  add constraint rp_notifications_kind_check
  check (kind in ('verification','payment','redemption','benefit_review','business_review','announcement','reward'));

-- ---------- Tables ----------

create table if not exists public.rp_referral_codes(
 driver_id uuid primary key references public.rp_profiles(id) on delete cascade,
 code text not null unique check (code ~ '^[A-Z2-9]{6}$'),
 created_at timestamptz not null default now()
);

create table if not exists public.rp_referrals(
 referred_id uuid primary key references public.rp_profiles(id) on delete cascade,
 referrer_id uuid not null references public.rp_profiles(id) on delete cascade,
 created_at timestamptz not null default now(),
 rewarded_at timestamptz,
 order_id text,
 check (referred_id <> referrer_id)
);
create index if not exists rp_referrals_referrer on public.rp_referrals(referrer_id);

-- The points ledger: positive earned, negative redeemed. `source` makes each
-- award happen once (redemption:<id>, order:<id>, referral:<driver>, ...).
create table if not exists public.rp_points(
 id uuid primary key default gen_random_uuid(),
 driver_id uuid not null references public.rp_profiles(id) on delete cascade,
 points integer not null check (points <> 0 and abs(points) <= 100000),
 reason text not null check (reason in ('benefit','renewal','referral','challenge','redeem')),
 source text not null check (length(source) between 3 and 120),
 created_at timestamptz not null default now(),
 unique (driver_id, source)
);
create index if not exists rp_points_driver on public.rp_points(driver_id, created_at desc);
create index if not exists rp_points_month on public.rp_points(created_at) where points > 0;

create table if not exists public.rp_challenges(
 id uuid primary key default gen_random_uuid(),
 title text not null check (length(title) between 3 and 80),
 description text not null default '' check (length(description) <= 300),
 kind text not null check (kind in ('uses','businesses','category','referrals')),
 category text check (category is null or category in ('combustible','comida','mantenimiento','salud','otros')),
 target integer not null check (target between 1 and 100),
 points integer not null check (points between 10 and 5000),
 starts_on date not null,
 ends_on date not null,
 is_active boolean not null default true,
 created_at timestamptz not null default now(),
 check (ends_on >= starts_on),
 check ((kind = 'category') = (category is not null))
);

create table if not exists public.rp_monthly_winners(
 month date primary key check (extract(day from month) = 1),
 driver_id uuid not null references public.rp_profiles(id) on delete cascade,
 points integer not null,
 grant_id uuid references public.rp_access_grants(id),
 created_at timestamptz not null default now()
);

do $$ declare t text; begin foreach t in array array['rp_referral_codes','rp_referrals','rp_points','rp_challenges','rp_monthly_winners'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant all on public.%I to service_role',t);
end loop; end $$;

-- ---------- Rules (change lib/platform/rewards.ts together) ----------
-- Use of a benefit 10 (first 3 a day) · monthly payment 50 · annual 600 ·
-- referral 100 · 300 points = 7 days · 1200 points = 30 days.

-- Free time added after whatever access the driver already has (paid or
-- granted), in Panama time. Nothing for lifetime access.
create or replace function public.rp_grant_free_time(p_driver uuid,p_kind text,p_interval interval,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare state jsonb; starts timestamptz; ends timestamptz; made uuid;
begin
 state:=public.rp_access_state(p_driver);
 if (state->>'lifetime')::boolean then return null; end if;
 starts:=greatest(now(),coalesce((state->>'valid_until')::timestamptz,now()));
 ends:=((starts at time zone 'America/Panama')+p_interval) at time zone 'America/Panama';
 insert into public.rp_access_grants(driver_id,kind,starts_at,ends_at,lifetime,reason,created_by)
 values(p_driver,p_kind,now(),ends,false,p_reason,null) returning id into made;
 return made;
end; $$;

-- How far a driver is in a challenge, from their own uses and referrals
-- inside its dates (Panama days).
create or replace function public.rp_challenge_progress(p_driver uuid,c public.rp_challenges)
returns integer language sql stable security definer set search_path='' as $$
 with win as (
  select (c.starts_on::timestamp at time zone 'America/Panama') as a,
         ((c.ends_on+1)::timestamp at time zone 'America/Panama') as b
 )
 select case c.kind
  when 'uses' then (select count(*)::int from public.rp_redemptions r,win where r.driver_id=p_driver and r.redeemed_at>=win.a and r.redeemed_at<win.b)
  when 'businesses' then (select count(distinct r.business_id)::int from public.rp_redemptions r,win where r.driver_id=p_driver and r.redeemed_at>=win.a and r.redeemed_at<win.b)
  when 'category' then (select count(*)::int from public.rp_redemptions r join public.rp_benefits x on x.id=r.benefit_id,win where r.driver_id=p_driver and x.category=c.category and r.redeemed_at>=win.a and r.redeemed_at<win.b)
  when 'referrals' then (select count(*)::int from public.rp_referrals f,win where f.referrer_id=p_driver and f.rewarded_at>=win.a and f.rewarded_at<win.b)
  else 0 end;
$$;

-- Awards every finished challenge that is still open. Safe to call often.
create or replace function public.rp_claim_challenges(p_driver uuid)
returns integer language plpgsql security definer set search_path='' as $$
declare c public.rp_challenges; today date:=(now() at time zone 'America/Panama')::date; n integer:=0;
begin
 for c in select * from public.rp_challenges where is_active and starts_on<=today and ends_on>=today loop
  if public.rp_challenge_progress(p_driver,c)>=c.target then
   insert into public.rp_points(driver_id,points,reason,source)
   values(p_driver,c.points,'challenge','challenge:'||c.id)
   on conflict(driver_id,source) do nothing;
   if found then
    n:=n+1;
    perform public.rp_notify(p_driver,'reward','Completaste un reto: '||c.title,'Sumaste '||c.points||' puntos.','/driver/rewards');
   end if;
  end if;
 end loop;
 return n;
end; $$;

-- ---------- Referral codes ----------

-- The driver's code, created the first time it's asked for.
create or replace function public.rp_referral_code(p_driver uuid)
returns text language plpgsql security definer set search_path='' as $$
declare v text; alphabet text:='ABCDEFGHJKMNPQRSTUVWXYZ23456789'; i integer;
begin
 select code into v from public.rp_referral_codes where driver_id=p_driver;
 if v is not null then return v; end if;
 if not exists(select 1 from public.rp_profiles where id=p_driver and role='driver' and closed_at is null) then
  raise exception 'Solo los conductores tienen código de invitación.';
 end if;
 loop
  v:='';
  for i in 1..6 loop v:=v||substr(alphabet,1+floor(random()*length(alphabet))::int,1); end loop;
  begin
   insert into public.rp_referral_codes(driver_id,code) values(p_driver,v);
   return v;
  exception when unique_violation then
   select code into v from public.rp_referral_codes where driver_id=p_driver;
   if v is not null then return v; end if;
  end;
 end loop;
end; $$;

-- Who invited this driver. Only once, and only before their first payment.
create or replace function public.rp_set_referral(p_driver uuid,p_code text)
returns void language plpgsql security definer set search_path='' as $$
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
 insert into public.rp_referrals(referred_id,referrer_id) values(p_driver,inviter);
end; $$;

-- ---------- Earning ----------

create or replace function public.rp_reward_redemption() returns trigger language plpgsql security definer set search_path='' as $$
declare today timestamptz:=(date_trunc('day',now() at time zone 'America/Panama') at time zone 'America/Panama');
begin
 begin
  if (select count(*) from public.rp_points where driver_id=new.driver_id and reason='benefit' and created_at>=today)<3 then
   insert into public.rp_points(driver_id,points,reason,source)
   values(new.driver_id,10,'benefit','redemption:'||new.id)
   on conflict(driver_id,source) do nothing;
  end if;
  perform public.rp_claim_challenges(new.driver_id);
 exception when others then
  insert into public.rp_admin_audit(action,subject_id,detail)
  values('rewards.error',new.driver_id,jsonb_build_object('on','redemption','id',new.id,'error',sqlerrm));
 end;
 return new;
end; $$;
drop trigger if exists rp_redemption_reward on public.rp_redemptions;
create trigger rp_redemption_reward after insert on public.rp_redemptions
 for each row execute function public.rp_reward_redemption();

create or replace function public.rp_reward_payment() returns trigger language plpgsql security definer set search_path='' as $$
declare f public.rp_referrals; made uuid;
begin
 if new.status<>'paid' or old.status is not distinct from 'paid' then return new; end if;
 begin
  insert into public.rp_points(driver_id,points,reason,source)
  values(new.driver_id,case new.plan when 'annual' then 600 else 50 end,'renewal','order:'||new.id)
  on conflict(driver_id,source) do nothing;
  -- First payment of an invited driver: the one who invited them gets a month.
  if not exists(select 1 from public.rp_payment_orders where driver_id=new.driver_id and status='paid' and id<>new.id) then
   select * into f from public.rp_referrals where referred_id=new.driver_id and rewarded_at is null for update;
   if f.referred_id is not null
      and exists(select 1 from public.rp_profiles where id=f.referrer_id and role='driver' and closed_at is null) then
    made:=public.rp_grant_free_time(f.referrer_id,'referral',interval '1 month','Referido: primer pago de un conductor invitado');
    update public.rp_referrals set rewarded_at=now(),order_id=new.id where referred_id=f.referred_id;
    insert into public.rp_points(driver_id,points,reason,source)
    values(f.referrer_id,100,'referral','referral:'||f.referred_id)
    on conflict(driver_id,source) do nothing;
    perform public.rp_notify(f.referrer_id,'reward','Ganaste un mes gratis',
     'Un conductor que invitaste hizo su primer pago. Sumamos un mes a tu membresía y 100 puntos.','/driver/rewards');
    perform public.rp_claim_challenges(f.referrer_id);
   end if;
  end if;
 exception when others then
  insert into public.rp_admin_audit(action,subject_id,detail)
  values('rewards.error',new.driver_id,jsonb_build_object('on','payment','id',new.id,'error',sqlerrm));
 end;
 return new;
end; $$;
drop trigger if exists rp_payment_reward on public.rp_payment_orders;
create trigger rp_payment_reward after update of status on public.rp_payment_orders
 for each row execute function public.rp_reward_payment();

-- ---------- Redeeming ----------

-- Trades points for free days (7 for 300, 30 for 1200). Returns the new end
-- of the driver's access.
create or replace function public.rp_redeem_points(p_driver uuid,p_days integer)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare cost integer; balance integer; state jsonb;
begin
 cost:=case p_days when 7 then 300 when 30 then 1200 else null end;
 if cost is null then raise exception 'Elige 7 o 30 días.'; end if;
 perform 1 from public.rp_profiles where id=p_driver and role='driver' and closed_at is null for update;
 if not found then raise exception 'Solo los conductores pueden canjear puntos.'; end if;
 state:=public.rp_access_state(p_driver);
 if state->>'status'<>'enabled' then raise exception 'Tu acceso está suspendido o cancelado. Contacta a RidePerks.'; end if;
 if (state->>'lifetime')::boolean then raise exception 'Tienes acceso permanente. No necesitas canjear días.'; end if;
 if (state->>'free')::boolean then raise exception 'El acceso gratuito sigue activo. Guarda tus puntos para cuando termine.'; end if;
 select coalesce(sum(points),0) into balance from public.rp_points where driver_id=p_driver;
 if balance<cost then raise exception 'Te faltan % puntos para este canje.',cost-balance; end if;
 perform public.rp_grant_free_time(p_driver,'reward',make_interval(days=>p_days),'Canje de '||cost||' puntos por '||p_days||' días');
 insert into public.rp_points(driver_id,points,reason,source)
 values(p_driver,-cost,'redeem','redeem:'||gen_random_uuid());
 return (public.rp_access_state(p_driver)->>'valid_until')::timestamptz;
end; $$;

-- ---------- Driver of the month ----------

-- Picks the winner of a past month (its first day, Panama time) and gives
-- them a month free. Once per month; returns the winner or null.
create or replace function public.rp_pick_monthly_winner(p_month date)
returns jsonb language plpgsql security definer set search_path='' as $$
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
   and r.role='driver' and r.status='verified' and r.closed_at is null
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

-- ---------- One read for the Recompensas screen ----------

create or replace function public.rp_rewards_summary(p_driver uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 with month_start as (
  select (date_trunc('month',now() at time zone 'America/Panama') at time zone 'America/Panama') as a
 ), today as (select (now() at time zone 'America/Panama')::date as d)
 select jsonb_build_object(
  'balance',(select coalesce(sum(points),0) from public.rp_points where driver_id=p_driver),
  'month_points',(select coalesce(sum(points),0) from public.rp_points,month_start
    where driver_id=p_driver and points>0 and reason in ('benefit','challenge','referral') and created_at>=month_start.a),
  'referred',(select count(*) from public.rp_referrals where referrer_id=p_driver),
  'referred_paid',(select count(*) from public.rp_referrals where referrer_id=p_driver and rewarded_at is not null),
  'invited_by',exists(select 1 from public.rp_referrals where referred_id=p_driver),
  'has_paid',exists(select 1 from public.rp_payment_orders where driver_id=p_driver and status='paid'),
  'show_in_ranking',(select show_in_ranking from public.rp_profiles where id=p_driver),
  'history',coalesce((select jsonb_agg(h order by h.created_at desc) from (
    select points,reason,created_at from public.rp_points where driver_id=p_driver order by created_at desc limit 20) h),'[]'::jsonb),
  'challenges',coalesce((select jsonb_agg(jsonb_build_object(
    'id',c.id,'title',c.title,'description',c.description,'target',c.target,'points',c.points,'ends_on',c.ends_on,
    'progress',least(public.rp_challenge_progress(p_driver,c),c.target),
    'done',exists(select 1 from public.rp_points x where x.driver_id=p_driver and x.source='challenge:'||c.id))
    order by c.ends_on,c.created_at)
   from public.rp_challenges c,today where c.is_active and c.starts_on<=today.d and c.ends_on>=today.d),'[]'::jsonb)
 );
$$;

revoke all on function public.rp_grant_free_time(uuid,text,interval,text),
 public.rp_challenge_progress(uuid,public.rp_challenges),
 public.rp_claim_challenges(uuid),public.rp_referral_code(uuid),public.rp_set_referral(uuid,text),
 public.rp_reward_redemption(),public.rp_reward_payment(),public.rp_redeem_points(uuid,integer),
 public.rp_pick_monthly_winner(date),public.rp_rewards_summary(uuid)
 from public,anon,authenticated;
grant execute on function public.rp_grant_free_time(uuid,text,interval,text),
 public.rp_challenge_progress(uuid,public.rp_challenges),
 public.rp_claim_challenges(uuid),public.rp_referral_code(uuid),public.rp_set_referral(uuid,text),
 public.rp_redeem_points(uuid,integer),public.rp_pick_monthly_winner(date),public.rp_rewards_summary(uuid)
 to service_role;

commit;
