-- A suspended driver can't earn or spend rewards (December 23, 2026, security
-- review). The three functions looked at the access block, which is another
-- thing: an account suspended for abusing invitations could still trade its
-- points for days before the team looked at it. Same functions as in
-- 202612040001 and 202612210001, with `status<>'suspended'` added.
begin;

create or replace function public.rp_redeem_points(p_driver uuid,p_days integer)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare cost integer; balance integer; state jsonb;
begin
 cost:=case p_days when 7 then 500 when 30 then 2000 else null end;
 if cost is null then raise exception 'Elige 7 o 30 días.'; end if;
 perform 1 from public.rp_profiles where id=p_driver and role='driver' and closed_at is null for update;
 if not found then raise exception 'Solo los conductores pueden canjear puntos.'; end if;
 state:=public.rp_access_state(p_driver);
 if state->>'status'<>'enabled' or exists(select 1 from public.rp_profiles where id=p_driver and status='suspended') then
  raise exception 'Tu acceso está suspendido o cancelado. Contacta a RidePerks.';
 end if;
 if (state->>'lifetime')::boolean then raise exception 'Tienes acceso permanente. No necesitas canjear días.'; end if;
 if (state->>'free')::boolean then raise exception 'El acceso gratuito sigue activo. Guarda tus puntos para cuando termine.'; end if;
 select coalesce(sum(points),0) into balance from public.rp_points where driver_id=p_driver;
 if balance<cost then raise exception 'Te faltan % puntos para este canje.',cost-balance; end if;
 perform public.rp_grant_free_time(p_driver,'reward',make_interval(days=>p_days),'Canje de '||cost||' puntos por '||p_days||' días');
 insert into public.rp_points(driver_id,points,reason,source)
 values(p_driver,-cost,'redeem','redeem:'||gen_random_uuid());
 return (public.rp_access_state(p_driver)->>'valid_until')::timestamptz;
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
      and exists(select 1 from public.rp_profiles where id=f.referrer_id and role='driver' and closed_at is null and status<>'suspended') then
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

create or replace function public.rp_set_referral(p_driver uuid, p_code text)
returns void language plpgsql security definer set search_path = '' as $$
declare inviter uuid; clean text:=upper(regexp_replace(coalesce(p_code,''),'[^A-Za-z0-9]','','g'));
begin
 perform 1 from public.rp_profiles where id=p_driver and role='driver' and closed_at is null for update;
 if not found then raise exception 'Solo los conductores pueden usar un código de invitación.'; end if;
 select driver_id into inviter from public.rp_referral_codes c
  where c.code=clean and exists(select 1 from public.rp_profiles p where p.id=c.driver_id and p.role='driver' and p.closed_at is null and p.status<>'suspended');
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

revoke all on function public.rp_redeem_points(uuid,integer),public.rp_reward_payment(),public.rp_set_referral(uuid,text) from public,anon,authenticated;
grant execute on function public.rp_redeem_points(uuid,integer),public.rp_set_referral(uuid,text) to service_role;
commit;
