-- "Volver a cuenta regular" in Admin → Acceso (December 6, 2026).
--
-- Until now an admin could add access (trial, courtesy, extension, lifetime)
-- and block it, but never take a grant back: a lifetime driver stayed
-- lifetime forever, and could not pay (rp_create_payment refuses lifetime).
--
-- New action 'reset' for rp_manage_access: cancels every active grant of the
-- driver (admin grants and the days earned with referrals or points; rows
-- stay, with status 'cancelled', for the record) and lifts any suspension or
-- cancellation. Paid time (rp_memberships) and payment history are never
-- touched: what the driver paid for, they keep. Audited as 'access.reset'.
--
-- Same function as 202609110002_access_and_review.sql otherwise. Apply in
-- production before pushing the admin code that offers the action.
begin;
create or replace function public.rp_manage_access(p_admin uuid,p_driver uuid,p_action text,p_kind text,p_end timestamptz,p_days integer,p_months integer,p_reason text) returns void language plpgsql security definer set search_path='' as $$
declare start_time timestamptz; end_time timestamptz; state jsonb; removed integer;
begin
 if not exists(select 1 from public.rp_admin_users where user_id=p_admin and is_active) then raise exception 'Identifica tu cuenta de administrador.'; end if;
 if length(trim(coalesce(p_reason,''))) not between 3 and 1000 then raise exception 'Escribe el motivo del cambio.'; end if;
 perform 1 from public.rp_profiles where id=p_driver and role='driver' for update;
 if not found then raise exception 'Conductor inexistente.'; end if;
 state:=public.rp_access_state(p_driver);
 if p_action in ('suspend','cancel','resume') then
 insert into public.rp_access_controls(driver_id,status,reason,changed_by) values(p_driver,case p_action when 'suspend' then 'suspended' when 'cancel' then 'cancelled' else 'enabled' end,p_reason,p_admin)
 on conflict(driver_id) do update set status=excluded.status,reason=excluded.reason,changed_by=excluded.changed_by,changed_at=now();
 elsif p_action='reset' then
 update public.rp_access_grants set status='cancelled' where driver_id=p_driver and status='active';
 get diagnostics removed = row_count;
 if removed=0 and coalesce(state->>'status','enabled')='enabled' then raise exception 'Esta cuenta ya es regular: no tiene accesos otorgados ni bloqueos.'; end if;
 update public.rp_access_controls set status='enabled',reason=p_reason,changed_by=p_admin,changed_at=now() where driver_id=p_driver and status<>'enabled';
 elsif p_action='grant' then
 if p_kind not in ('trial','courtesy','extension','lifetime') or p_kind is null then raise exception 'Tipo inválido.'; end if;
 start_time:=now(); end_time:=p_end;
 if p_kind='extension' then
 if (state->>'lifetime')::boolean then raise exception 'El conductor ya tiene acceso permanente.'; end if;
 if coalesce(p_days,0)<0 or coalesce(p_days,0)>3660 or coalesce(p_months,0)<0 or coalesce(p_months,0)>120 or coalesce(p_days,0)+coalesce(p_months,0)=0 then raise exception 'Indica días o meses válidos.'; end if;
 start_time:=greatest(now(),(state->>'valid_until')::timestamptz);
 end_time:=((start_time at time zone 'America/Panama')+make_interval(days=>coalesce(p_days,0),months=>coalesce(p_months,0))) at time zone 'America/Panama';
 elsif p_kind='lifetime' then
 if (state->>'lifetime')::boolean then raise exception 'El conductor ya tiene acceso permanente.'; end if;
 end_time:=null;
 elsif end_time is null or end_time<=now() then raise exception 'Indica una fecha de vencimiento futura.';
 end if;
 insert into public.rp_access_grants(driver_id,kind,starts_at,ends_at,lifetime,reason,created_by) values(p_driver,p_kind,case when p_kind='extension' then now() else start_time end,end_time,p_kind='lifetime',p_reason,p_admin);
 else raise exception 'Acción inválida.';
 end if;
 insert into public.rp_admin_audit(action,subject_id,actor_id,detail) values('access.'||p_action,p_driver,p_admin,jsonb_build_object('kind',case when p_action='grant' then p_kind end,'reason',p_reason,'removed_grants',removed,'before',state,'after',public.rp_access_state(p_driver)));
end; $$;
revoke all on function public.rp_manage_access(uuid,uuid,text,text,timestamptz,integer,integer,text) from public,anon,authenticated;
grant execute on function public.rp_manage_access(uuid,uuid,text,text,timestamptz,integer,integer,text) to service_role;
commit;
