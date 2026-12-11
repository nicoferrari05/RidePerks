-- Pausing, reactivating and removing a benefit need RidePerks' approval
-- (December 12, 2026, the user's decision, written into the merchant
-- contract's cláusula CUARTA and Normas 1.2).
--
-- Until now an owner paused or reactivated a benefit at once and could not
-- remove one at all. Now each of those is a request that waits in admin →
-- Revisiones; the benefit stays exactly as published until an admin decides.
-- Approving applies it: a pause switches is_active off, a reactivation
-- switches it on, a removal runs rp_admin_remove_benefit (deleted if never
-- used, archived otherwise). The owner is notified either way.
-- Name and description changes don't come here: the server applies them
-- directly (lib/platform/business-actions.ts); every other change to a
-- benefit still goes through rp_benefit_revisions.
begin;

create table if not exists public.rp_benefit_requests(
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.rp_businesses(id) on delete cascade,
 -- set null: approving a removal may delete the benefit; the request and
 -- its title stay as history.
 benefit_id uuid references public.rp_benefits(id) on delete set null,
 benefit_title text not null,
 action text not null check(action in ('pause','resume','remove')),
 status text not null default 'pending' check(status in ('pending','approved','rejected','cancelled')),
 created_by uuid not null references public.rp_profiles(id),
 reviewed_by uuid references public.rp_profiles(id),
 review_notes text, reviewed_at timestamptz,
 created_at timestamptz not null default now()
);
-- One open request per benefit.
create unique index if not exists rp_benefit_one_pending_request on public.rp_benefit_requests(benefit_id) where status='pending';
create index if not exists rp_benefit_requests_business on public.rp_benefit_requests(business_id,created_at desc);
alter table public.rp_benefit_requests enable row level security;
revoke all on public.rp_benefit_requests from public,anon,authenticated;
grant all on public.rp_benefit_requests to service_role;

create or replace function public.rp_review_benefit_request(p_admin uuid,p_request uuid,p_approve boolean,p_notes text)
returns text language plpgsql security definer set search_path='' as $$
declare r public.rp_benefit_requests; b public.rp_benefits;
begin
 if not exists(select 1 from public.rp_admin_users where user_id=p_admin and is_active) then raise exception 'Identifica tu cuenta de administrador.'; end if;
 select * into r from public.rp_benefit_requests where id=p_request for update;
 if r.id is null or r.status<>'pending' then raise exception 'Esta solicitud ya no está pendiente.'; end if;
 select * into b from public.rp_benefits where id=r.benefit_id for update;
 -- The benefit was removed meanwhile (by an admin): nothing left to decide.
 if b.id is null or b.archived_at is not null then
  update public.rp_benefit_requests set status='cancelled',reviewed_by=p_admin,reviewed_at=now() where id=r.id;
  return 'cancelled';
 end if;
 if not p_approve and length(trim(coalesce(p_notes,'')))<3 then raise exception 'Explica al comercio por qué no se aprueba.'; end if;
 if p_approve and r.action='resume' and b.admin_paused then
  raise exception 'RidePerks pausó este beneficio. Reactívalo desde la ficha del comercio.';
 end if;
 update public.rp_benefit_requests set status=case when p_approve then 'approved' else 'rejected' end,
  reviewed_by=p_admin,reviewed_at=now(),review_notes=left(p_notes,1000) where id=r.id;
 if p_approve then
  if r.action='pause' then update public.rp_benefits set is_active=false where id=b.id;
  elsif r.action='resume' then update public.rp_benefits set is_active=true where id=b.id;
  else perform public.rp_admin_remove_benefit(b.id,p_admin);
  end if;
 end if;
 perform public.rp_notify(r.created_by,'benefit_review',
  case when not p_approve then 'Solicitud no aprobada: '
       when r.action='pause' then 'Beneficio pausado: '
       when r.action='resume' then 'Beneficio reactivado: '
       else 'Beneficio eliminado: ' end||r.benefit_title,
  case when not p_approve then coalesce(nullif(trim(p_notes),''),'RidePerks no aprobó tu solicitud.')
       when r.action='pause' then 'RidePerks aprobó la pausa. Ya no se ve para los conductores.'
       when r.action='resume' then 'RidePerks lo aprobó. Ya se ve de nuevo para los conductores.'
       else 'RidePerks aprobó tu solicitud. Ya no aparece para los conductores.' end,
  '/business/benefits');
 insert into public.rp_admin_audit(action,subject_id,actor_id,detail)
  values('benefit.request',r.id,p_admin,jsonb_build_object('action',r.action,'approved',p_approve,'benefit_id',b.id,'title',r.benefit_title,'notes',left(p_notes,1000)));
 return case when p_approve then 'approved' else 'rejected' end;
end; $$;
revoke all on function public.rp_review_benefit_request(uuid,uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.rp_review_benefit_request(uuid,uuid,boolean,text) to service_role;

commit;
