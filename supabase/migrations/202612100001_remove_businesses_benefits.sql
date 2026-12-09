-- Removing businesses and benefits from the admin (December 10, 2026).
--
-- One "Eliminar" button, two outcomes:
-- * Never used (no redemption on record): the row is deleted for real, with
--   everything that only existed for it (unused codes, proposals, staff
--   links, invites, favorites).
-- * Used at least once: it is archived. It disappears from the admin lists,
--   both apps, the catalog and the merchant portal, but drivers' savings
--   history, ratings and the business's statistics stay intact, and an
--   admin can restore it from "Archivados".
-- Archiving also pauses it (is_active = false), so every place that already
-- filters on is_active hides it without further changes.
begin;

alter table public.rp_businesses add column if not exists archived_at timestamptz;
alter table public.rp_benefits add column if not exists archived_at timestamptz;
create index if not exists rp_businesses_archived on public.rp_businesses(archived_at);
create index if not exists rp_benefits_archived on public.rp_benefits(archived_at);

-- A benefit: deleted if no driver ever used it, otherwise archived.
create or replace function public.rp_admin_remove_benefit(p_id uuid, p_actor uuid default null)
returns text language plpgsql security definer set search_path='' as $$
declare b public.rp_benefits; used boolean;
begin
 select * into b from public.rp_benefits where id=p_id for update;
 if b.id is null then raise exception 'Este beneficio ya no existe.'; end if;
 used := exists(select 1 from public.rp_redemptions where benefit_id=p_id);
 if used then
  update public.rp_benefits set archived_at=coalesce(archived_at,now()),is_active=false,admin_paused=true where id=p_id;
  -- Open proposals for it would otherwise wait in Revisiones forever.
  delete from public.rp_benefit_revisions where benefit_id=p_id and status in ('draft','pending','returned');
  insert into public.rp_admin_audit(action,subject_id,actor_id,detail)
   values('benefit.archive',p_id,p_actor,jsonb_build_object('title',b.title,'business_id',b.business_id));
  return 'archived';
 end if;
 delete from public.rp_qr_tokens where benefit_id=p_id;
 delete from public.rp_benefit_revisions where benefit_id=p_id;
 delete from public.rp_benefits where id=p_id;
 insert into public.rp_admin_audit(action,subject_id,actor_id,detail)
  values('benefit.delete',p_id,p_actor,jsonb_build_object('title',b.title,'business_id',b.business_id));
 return 'deleted';
end; $$;

-- A business: deleted with its benefits if none of them was ever used,
-- otherwise archived together with every benefit it still has. Archiving
-- unlinks the owner (so that account can run another business), signs out
-- staff and PIN devices and cancels open invitations and proposals.
create or replace function public.rp_admin_remove_business(p_id uuid, p_actor uuid default null)
returns text language plpgsql security definer set search_path='' as $$
declare s public.rp_businesses; used boolean; stamp timestamptz := now();
begin
 select * into s from public.rp_businesses where id=p_id for update;
 if s.id is null then raise exception 'Este comercio ya no existe.'; end if;
 used := exists(select 1 from public.rp_redemptions where business_id=p_id);
 if used then
  update public.rp_benefits set archived_at=stamp,is_active=false,admin_paused=true
   where business_id=p_id and archived_at is null;
  update public.rp_businesses set archived_at=stamp,is_active=false,owner_user_id=null,
   pin_hash=null,pin_set_at=null,pin_version=pin_version+1 where id=p_id;
  update public.rp_business_members set is_active=false where business_id=p_id;
  update public.rp_business_invites set revoked_at=coalesce(revoked_at,stamp) where business_id=p_id and accepted_at is null;
  delete from public.rp_benefit_revisions where business_id=p_id and status in ('draft','pending','returned');
  delete from public.rp_business_changes where business_id=p_id and status='pending';
  insert into public.rp_admin_audit(action,subject_id,actor_id,detail)
   values('business.archive',p_id,p_actor,jsonb_build_object('name',s.name,'owner_user_id',s.owner_user_id));
  return 'archived';
 end if;
 delete from public.rp_qr_tokens where benefit_id in (select id from public.rp_benefits where business_id=p_id);
 delete from public.rp_benefit_revisions where business_id=p_id;
 delete from public.rp_benefits where business_id=p_id;
 delete from public.rp_business_changes where business_id=p_id;
 delete from public.rp_business_invites where business_id=p_id;
 delete from public.rp_business_members where business_id=p_id;
 delete from public.rp_redemption_feedback where business_id=p_id;
 delete from public.rp_businesses where id=p_id;
 insert into public.rp_admin_audit(action,subject_id,actor_id,detail)
  values('business.delete',p_id,p_actor,jsonb_build_object('name',s.name));
 return 'deleted';
end; $$;

-- Restoring brings it back paused: an admin turns it on when it is ready.
-- A business brings back the benefits archived with it (same stamp); the
-- owner has to be linked again and a new PIN typed.
create or replace function public.rp_admin_restore_business(p_id uuid, p_actor uuid default null)
returns void language plpgsql security definer set search_path='' as $$
declare stamp timestamptz;
begin
 select archived_at into stamp from public.rp_businesses where id=p_id for update;
 if stamp is null then raise exception 'Este comercio no está archivado.'; end if;
 update public.rp_benefits set archived_at=null where business_id=p_id and archived_at=stamp;
 update public.rp_businesses set archived_at=null,is_active=false where id=p_id;
 insert into public.rp_admin_audit(action,subject_id,actor_id) values('business.restore',p_id,p_actor);
end; $$;

create or replace function public.rp_admin_restore_benefit(p_id uuid, p_actor uuid default null)
returns void language plpgsql security definer set search_path='' as $$
declare b public.rp_benefits;
begin
 select * into b from public.rp_benefits where id=p_id for update;
 if b.archived_at is null then raise exception 'Este beneficio no está archivado.'; end if;
 if exists(select 1 from public.rp_businesses where id=b.business_id and archived_at is not null) then
  raise exception 'Primero restaura su comercio.';
 end if;
 update public.rp_benefits set archived_at=null,is_active=false where id=p_id;
 insert into public.rp_admin_audit(action,subject_id,actor_id) values('benefit.restore',p_id,p_actor);
end; $$;

revoke all on function public.rp_admin_remove_benefit(uuid,uuid),public.rp_admin_remove_business(uuid,uuid),
 public.rp_admin_restore_business(uuid,uuid),public.rp_admin_restore_benefit(uuid,uuid) from public,anon,authenticated;
grant execute on function public.rp_admin_remove_benefit(uuid,uuid),public.rp_admin_remove_business(uuid,uuid),
 public.rp_admin_restore_business(uuid,uuid),public.rp_admin_restore_benefit(uuid,uuid) to service_role;

commit;
