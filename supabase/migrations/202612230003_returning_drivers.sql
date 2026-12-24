-- An invitation counts for people who join for the first time (December 23,
-- 2026). The month for inviting is paid on somebody's first payment, and an
-- account opened again looks like a new person. Two things are added:
--
--  * When someone who has paid closes their account, two keyed hashes stay for
--    up to 12 months (email and phone, made by the server with a secret the
--    database doesn't have). They hang from nothing: no account, no name, and
--    only the month they expire, so the closing time can't tie them to anyone.
--  * Another driver account with the same phone that has already paid, or the
--    inviter's own phone, doesn't count as a new driver either.
--
-- Safe to apply before the code: rp_set_referral keeps answering to its two
-- arguments. The privacy policy of the same date says all this.
begin;

create table if not exists public.rp_closed_marks(
 mark text primary key check (mark ~ '^[0-9a-f]{64}$'),
 expires_at timestamptz not null
);
create index if not exists rp_closed_marks_expiry on public.rp_closed_marks(expires_at);
alter table public.rp_closed_marks enable row level security;
revoke all on table public.rp_closed_marks from public,anon,authenticated;
grant select,insert,update,delete on table public.rp_closed_marks to service_role;

-- A Panamanian mobile has eight digits; people write it with or without +507.
create or replace function public.rp_phone_key(p_phone text) returns text language sql immutable set search_path='' as $$
 select case when length(d)>=8 then right(d,8) end from (select regexp_replace(coalesce(p_phone,''),'[^0-9]','','g') d) x;
$$;
create index if not exists rp_profiles_phone_key on public.rp_profiles(public.rp_phone_key(phone)) where phone is not null;

-- Has the person behind this account paid from another one that is still open?
create or replace function public.rp_paid_elsewhere(p_driver uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(
  select 1 from public.rp_profiles me
  join public.rp_profiles other on other.id<>me.id and public.rp_phone_key(other.phone)=public.rp_phone_key(me.phone)
  join public.rp_payment_orders o on o.driver_id=other.id and o.status='paid'
  where me.id=p_driver);
$$;

-- Called just before an account closes. Whoever never paid leaves nothing.
create or replace function public.rp_remember_closed(p_driver uuid, p_marks text[]) returns integer language plpgsql security definer set search_path='' as $$
declare kept integer;
begin
 if not exists(select 1 from public.rp_payment_orders where driver_id=p_driver and status='paid') then return 0; end if;
 -- Their other account may already hold a friend's code; this one is about to
 -- lose the phone that tells they are the same person.
 delete from public.rp_referrals r using public.rp_profiles me,public.rp_profiles other
  where me.id=p_driver and other.id<>me.id and public.rp_phone_key(other.phone)=public.rp_phone_key(me.phone)
   and r.referred_id=other.id and r.rewarded_at is null;
 insert into public.rp_closed_marks(mark,expires_at)
 select distinct m,date_trunc('month',now()+interval '12 months') from unnest(p_marks) m where m is not null
 on conflict(mark) do update set expires_at=excluded.expires_at;
 get diagnostics kept=row_count;
 return kept;
end; $$;

-- Same function as in 202612230002 with the two checks added.
drop function if exists public.rp_set_referral(uuid,text);
create or replace function public.rp_set_referral(p_driver uuid, p_code text, p_marks text[] default '{}')
returns void language plpgsql security definer set search_path = '' as $$
declare inviter uuid; clean text:=upper(regexp_replace(coalesce(p_code,''),'[^A-Za-z0-9]','','g'));
begin
 perform 1 from public.rp_profiles where id=p_driver and role='driver' and closed_at is null for update;
 if not found then raise exception 'Solo los conductores pueden usar un código de invitación.'; end if;
 select driver_id into inviter from public.rp_referral_codes c
  where c.code=clean and exists(select 1 from public.rp_profiles p where p.id=c.driver_id and p.role='driver' and p.closed_at is null and p.status<>'suspended');
 if inviter is null then raise exception 'Ese código de invitación no existe. Revísalo o déjalo vacío.'; end if;
 if inviter=p_driver or exists(select 1 from public.rp_profiles a join public.rp_profiles b on public.rp_phone_key(a.phone)=public.rp_phone_key(b.phone) where a.id=p_driver and b.id=inviter) then
  raise exception 'No puedes usar tu propio código.';
 end if;
 if exists(select 1 from public.rp_referrals where referred_id=p_driver) then raise exception 'Ya registraste quién te invitó.'; end if;
 if exists(select 1 from public.rp_payment_orders where driver_id=p_driver and status='paid') then
  raise exception 'El código de invitación se agrega antes de tu primer pago.';
 end if;
 if public.rp_paid_elsewhere(p_driver) or exists(select 1 from public.rp_closed_marks where mark=any(p_marks) and expires_at>now()) then
  raise exception 'El código de invitación es para quienes se suman por primera vez.';
 end if;
 -- One at a time, so both sides of a pair can't get in at the same moment.
 perform pg_advisory_xact_lock(hashtext('rp_set_referral'));
 if exists(select 1 from public.rp_referrals where referred_id=inviter and referrer_id=p_driver) then
  raise exception 'Tú invitaste a ese conductor. No pueden invitarse entre los dos.';
 end if;
 insert into public.rp_referrals(referred_id,referrer_id) values(p_driver,inviter);
end; $$;

-- Same function as in 202612230002; the month now also waits for rp_paid_elsewhere.
create or replace function public.rp_reward_payment() returns trigger language plpgsql security definer set search_path='' as $$
declare f public.rp_referrals; made uuid;
begin
 if new.status<>'paid' or old.status is not distinct from 'paid' then return new; end if;
 begin
  insert into public.rp_points(driver_id,points,reason,source)
  values(new.driver_id,case new.plan when 'annual' then 300 else 25 end,'renewal','order:'||new.id)
  on conflict(driver_id,source) do nothing;
  -- First payment of an invited driver: the one who invited them gets a month.
  if not exists(select 1 from public.rp_payment_orders where driver_id=new.driver_id and status='paid' and id<>new.id)
     and not public.rp_paid_elsewhere(new.driver_id) then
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

revoke all on function public.rp_phone_key(text),public.rp_paid_elsewhere(uuid),public.rp_remember_closed(uuid,text[]),public.rp_set_referral(uuid,text,text[]),public.rp_reward_payment() from public,anon,authenticated;
grant execute on function public.rp_phone_key(text),public.rp_paid_elsewhere(uuid),public.rp_remember_closed(uuid,text[]),public.rp_set_referral(uuid,text,text[]) to service_role;
commit;
