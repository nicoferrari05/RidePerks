-- Several people can run one business (December 23, 2026, the user's request).
-- Until now a business had one owner, and an account could own one business.
-- rp_business_members already keeps a role per person, so the change is small:
-- any number of active members with role 'owner', all with the same rights.
-- rp_businesses.owner_user_id stays as the first contact: older code reads it,
-- and when that person leaves, the next owner takes the place.
-- Safe to apply before the code: the site of today keeps working on it.
begin;

alter table public.rp_businesses drop constraint if exists rp_businesses_owner_user_id_key;
create index if not exists rp_businesses_owner on public.rp_businesses(owner_user_id) where owner_user_id is not null;
drop index if exists public.rp_business_one_owner;

-- Changing the first contact used to switch off every other owner.
create or replace function public.rp_sync_business_owner() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and old.owner_user_id is not null and old.owner_user_id is distinct from new.owner_user_id then
  update public.rp_business_members set is_active=false where business_id=new.id and role='owner' and user_id=old.owner_user_id;
 end if;
 if new.owner_user_id is not null then
  insert into public.rp_business_members(business_id,user_id,role,is_active) values(new.id,new.owner_user_id,'owner',true)
  on conflict(business_id,user_id) do update set role='owner',is_active=true;
 end if;
 return new;
end; $$;

create or replace function public.rp_business_role(p_user uuid,p_business uuid) returns text language sql stable security definer set search_path='' as $$
 select case when b.owner_user_id=p_user then 'owner' else m.role end from public.rp_businesses b
 join public.rp_profiles p on p.id=p_user and p.role='business' and p.status<>'suspended'
 left join public.rp_business_members m on m.business_id=b.id and m.user_id=p_user and m.is_active
 where b.id=p_business and b.is_active and (b.owner_user_id=p_user or m.user_id is not null);
$$;

-- The admin adds or removes one owner at a time.
create or replace function public.rp_set_business_owner(p_business uuid,p_user uuid,p_on boolean,p_actor uuid default null)
returns void language plpgsql security definer set search_path='' as $$
declare s public.rp_businesses; heir uuid;
begin
 select * into s from public.rp_businesses where id=p_business for update;
 if s.id is null then raise exception 'El comercio ya no existe.'; end if;
 if p_on then
  if s.archived_at is not null then raise exception 'Restaura el comercio antes de agregar responsables.'; end if;
  perform 1 from public.rp_profiles where id=p_user and role='business' and status<>'suspended' and closed_at is null for share;
  if not found then raise exception 'El responsable debe tener una cuenta de comercio activa.'; end if;
  if (select count(*) from public.rp_business_members where business_id=p_business and role='owner' and is_active and user_id<>p_user)>=10 then
   raise exception 'Un comercio puede tener hasta 10 responsables.';
  end if;
  if s.owner_user_id is null then
   update public.rp_businesses set owner_user_id=p_user where id=p_business;
  else
   insert into public.rp_business_members(business_id,user_id,role,is_active) values(p_business,p_user,'owner',true)
   on conflict(business_id,user_id) do update set role='owner',is_active=true;
  end if;
 else
  update public.rp_business_members set is_active=false where business_id=p_business and user_id=p_user and role='owner' and is_active;
  if not found and s.owner_user_id is distinct from p_user then raise exception 'Esa persona ya no es responsable.'; end if;
  if s.owner_user_id=p_user then
   select m.user_id into heir from public.rp_business_members m join public.rp_profiles p on p.id=m.user_id
   where m.business_id=p_business and m.role='owner' and m.is_active and m.user_id<>p_user and p.status<>'suspended' and p.closed_at is null
   order by m.created_at,m.user_id limit 1;
   update public.rp_businesses set owner_user_id=heir where id=p_business;
  end if;
 end if;
 insert into public.rp_admin_audit(action,subject_id,actor_id,detail)
 values(case when p_on then 'business.owner.add' else 'business.owner.remove' end,p_business,p_actor,jsonb_build_object('user_id',p_user));
end; $$;

-- Saving a business touches its owner only when the caller sends one (the
-- site before this change does; the new one uses rp_set_business_owner).
create or replace function public.rp_save_business(p_id uuid,p_values jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare owner_id uuid := nullif(p_values->>'owner_user_id','')::uuid; saved uuid;
begin
 if owner_id is not null and not exists(select 1 from public.rp_profiles where id=owner_id) then raise exception 'No existe esa cuenta. El responsable debe registrarse primero.'; end if;
 if owner_id is not null and not exists(select 1 from public.rp_profiles where id=owner_id and role='business') then raise exception 'La cuenta responsable debe ser una cuenta de comercio.'; end if;
 if p_id is null then
 insert into public.rp_businesses(name,description,address,phone,category,owner_user_id)
 values(p_values->>'name',p_values->>'description',p_values->>'address',p_values->>'phone',p_values->>'category',owner_id) returning id into saved;
 else
 update public.rp_businesses set name=p_values->>'name',description=p_values->>'description',address=p_values->>'address',phone=p_values->>'phone',category=p_values->>'category',
  owner_user_id=case when p_values ? 'owner_user_id' then owner_id else owner_user_id end where id=p_id returning id into saved;
 if saved is null then raise exception 'El comercio ya no existe.'; end if;
 end if;
 insert into public.rp_admin_audit(action,subject_id) values('business.save',saved);
 return saved;
end; $$;

-- An owner who opens a staff link must not lose the owner's role.
create or replace function public.rp_accept_business_invite(p_user uuid,p_hash text) returns uuid language plpgsql security definer set search_path='' as $$
declare i public.rp_business_invites;
begin
 perform 1 from public.rp_profiles where id=p_user and role='business' and status<>'suspended' for update;
 if not found then raise exception 'Inicia sesión con una cuenta de comercio.'; end if;
 select * into i from public.rp_business_invites where token_hash=p_hash for update;
 if i.id is null or i.expires_at<=now() or i.revoked_at is not null or i.accepted_at is not null then raise exception 'La invitación venció o ya fue utilizada.'; end if;
 if public.rp_business_role(i.created_by,i.business_id) is distinct from 'owner' then raise exception 'La invitación ya no está autorizada.'; end if;
 if exists(select 1 from public.rp_businesses where id=i.business_id and owner_user_id=p_user)
  or exists(select 1 from public.rp_business_members where business_id=i.business_id and user_id=p_user and role='owner' and is_active)
 then raise exception 'Ya eres responsable de este comercio.'; end if;
 insert into public.rp_business_members(business_id,user_id,role,is_active) values(i.business_id,p_user,'staff',true)
 on conflict(business_id,user_id) do update set role='staff',is_active=true;
 update public.rp_business_invites set accepted_at=now(),accepted_by=p_user where id=i.id;
 return i.business_id;
end; $$;

-- Closing an account hands its businesses to their next owner. Same function
-- as in 202610200001 with that loop added.
create or replace function public.rp_close_profile(p_id uuid, p_reason text)
returns void language plpgsql security definer set search_path='' as $$
declare shop uuid;
begin
 if length(trim(coalesce(p_reason,''))) not between 3 and 1000 then raise exception 'Escribe el motivo del cierre.'; end if;
 perform 1 from public.rp_profiles where id=p_id for update;
 if not found then raise exception 'Cuenta inexistente.'; end if;
 for shop in select id from public.rp_businesses where owner_user_id=p_id order by id loop
  perform public.rp_set_business_owner(shop,p_id,false,null);
 end loop;
 update public.rp_profiles set full_name='',phone=null,platform=null,status='suspended',closed_at=now(),updated_at=now() where id=p_id;
 update public.rp_business_members set is_active=false where user_id=p_id and is_active;
 delete from public.rp_favorite_benefits where driver_id=p_id;
 delete from public.rp_favorite_businesses where driver_id=p_id;
 delete from public.rp_notifications where user_id=p_id;
 update public.rp_redemption_feedback set comment='' where driver_id=p_id;
 insert into public.rp_admin_audit(action,subject_id,detail) values('profile.close',p_id,jsonb_build_object('reason',p_reason));
end; $$;

revoke all on function public.rp_set_business_owner(uuid,uuid,boolean,uuid),public.rp_sync_business_owner(),public.rp_business_role(uuid,uuid),public.rp_save_business(uuid,jsonb),public.rp_accept_business_invite(uuid,text),public.rp_close_profile(uuid,text) from public,anon,authenticated;
grant execute on function public.rp_set_business_owner(uuid,uuid,boolean,uuid),public.rp_business_role(uuid,uuid),public.rp_save_business(uuid,jsonb),public.rp_accept_business_invite(uuid,text),public.rp_close_profile(uuid,text) to service_role;
commit;
