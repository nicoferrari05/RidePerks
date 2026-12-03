-- RidePerks Rewards, stricter rules (decided by the user on December 3,
-- 2026): drivers have to work more for free days.
--
--   Use of a benefit 5 (first 2 a day) · monthly payment 25 · annual 300 ·
--   referral 100 (plus the month free, unchanged) · 500 points = 7 days ·
--   2000 points = 30 days. Driver of the month unchanged (one month free).
--
-- Points already earned stay as they are. Only these three functions change;
-- their triggers and grants stay. Change lib/platform/rewards.ts together.
-- Idempotent. Apply before deploying the code that shows the new numbers.
begin;

create or replace function public.rp_reward_redemption() returns trigger language plpgsql security definer set search_path='' as $$
declare today timestamptz:=(date_trunc('day',now() at time zone 'America/Panama') at time zone 'America/Panama');
begin
 begin
  if (select count(*) from public.rp_points where driver_id=new.driver_id and reason='benefit' and created_at>=today)<2 then
   insert into public.rp_points(driver_id,points,reason,source)
   values(new.driver_id,5,'benefit','redemption:'||new.id)
   on conflict(driver_id,source) do nothing;
  end if;
  perform public.rp_claim_challenges(new.driver_id);
 exception when others then
  insert into public.rp_admin_audit(action,subject_id,detail)
  values('rewards.error',new.driver_id,jsonb_build_object('on','redemption','id',new.id,'error',sqlerrm));
 end;
 return new;
end; $$;

create or replace function public.rp_reward_payment() returns trigger language plpgsql security definer set search_path='' as $$
declare f public.rp_referrals; made uuid;
begin
 if new.status<>'paid' or old.status is not distinct from 'paid' then return new; end if;
 begin
  insert into public.rp_points(driver_id,points,reason,source)
  values(new.driver_id,case new.plan when 'annual' then 300 else 25 end,'renewal','order:'||new.id)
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

-- Trades points for free days (7 for 500, 30 for 2000). Returns the new end
-- of the driver's access.
create or replace function public.rp_redeem_points(p_driver uuid,p_days integer)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare cost integer; balance integer; state jsonb;
begin
 cost:=case p_days when 7 then 500 when 30 then 2000 else null end;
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

commit;
