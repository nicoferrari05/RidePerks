-- The six characters a driver reads out at the counter come from the database's
-- secure random source (December 22, 2026). They came from random(), which is
-- made to be fast, not to be impossible to predict. Same length, same letters,
-- same rules; only the line that makes the code changes. Idempotent.
begin;

create or replace function public.rp_issue_token(p_driver uuid,p_benefit uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare p public.rp_profiles; b public.rp_benefits; q public.rp_qr_tokens; usages integer; today date := (now() at time zone 'America/Panama')::date; new_code text;
begin
 select * into p from public.rp_profiles where id=p_driver for update;
 if p.id is null or p.role <> 'driver' or p.status <> 'verified' then raise exception 'Verifica tu cuenta antes de usar beneficios.'; end if;
 if not public.rp_has_access(p_driver) then raise exception 'Activa tu membresía para usar beneficios.'; end if;
 select * into b from public.rp_benefits where id=p_benefit for update;
 if b.id is null or not b.is_active or (b.valid_from is not null and b.valid_from > today) or (b.valid_until is not null and b.valid_until < today)
 or not exists(select 1 from public.rp_businesses where id=b.business_id and is_active)
 then raise exception 'Este beneficio ya no está disponible.'; end if;
 select count(*) into usages from public.rp_redemptions where driver_id=p_driver and benefit_id=p_benefit
 and redeemed_at >= (date_trunc('month',now() at time zone 'America/Panama') at time zone 'America/Panama');
 if b.monthly_limit is not null and usages >= b.monthly_limit then raise exception 'Ya alcanzaste el límite de usos de este mes.'; end if;
 select * into q from public.rp_qr_tokens where driver_id=p_driver and benefit_id=p_benefit and status='pending' and expires_at>now() order by created_at desc limit 1;
 if q.id is null then
  update public.rp_qr_tokens set status='expired' where driver_id=p_driver and benefit_id=p_benefit and status='pending';
  loop
   new_code := upper(substr(gen_random_uuid()::text,1,6));
   begin
    insert into public.rp_qr_tokens(driver_id,benefit_id,short_code) values(p_driver,p_benefit,new_code) returning * into q;
    exit;
   exception when unique_violation then
    -- short_code collided with another currently-pending token; retry with a new one.
   end;
  end loop;
 end if;
 return jsonb_build_object('token',q.token,'short_code',q.short_code,'expires_at',q.expires_at,'status',q.status);
end; $$;
revoke all on function public.rp_issue_token(uuid,uuid) from public,anon,authenticated;
grant execute on function public.rp_issue_token(uuid,uuid) to service_role;

-- Supabase's own trigger function came callable by everyone. Calling it does
-- nothing, but nobody has to.
do $$ begin
 if to_regprocedure('public.rls_auto_enable()') is not null then
  revoke all on function public.rls_auto_enable() from public,anon,authenticated;
 end if;
end $$;

commit;
