-- Notices that lead with what matters (December 22, 2026): the push of a
-- confirmed benefit opens with the money saved, the payment's with "activa",
-- and the verification's says the next step and opens it. Same triggers, same
-- kinds; only the texts and one link change. Idempotent.
begin;

create or replace function public.rp_notify_redemption() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform public.rp_notify(new.driver_id,'redemption',
  case when coalesce(new.savings_amount,0)>0 then 'Ahorraste $'||to_char(new.savings_amount,'FM999990.00') else 'Beneficio confirmado' end,
  new.benefit_title||' en '||new.business_name||'. Cuéntanos cómo te fue.',
  '/driver/history');
 return new;
end; $$;

create or replace function public.rp_notify_payment() returns trigger language plpgsql security definer set search_path='' as $$
declare ends timestamp := new.period_end at time zone 'America/Panama';
begin
 if new.status='paid' and old.status is distinct from 'paid' then
  perform public.rp_notify(new.driver_id,'payment','Tu membresía está activa',
   'Recibimos tu pago. Vale hasta el '||extract(day from ends)::integer||' de '||
   (array['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'])[extract(month from ends)::integer]||
   ' de '||extract(year from ends)::integer||'.','/driver/membership');
 end if;
 return new;
end; $$;

create or replace function public.rp_notify_verification() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.status='pending' and new.status='approved' then
  -- With access already (free, permanent or a gift) there's nothing to pay.
  if public.rp_has_access(new.driver_id) then
   perform public.rp_notify(new.driver_id,'verification','Ya estás verificado','Tus beneficios te esperan.','/driver/benefits');
  else
   perform public.rp_notify(new.driver_id,'verification','Ya estás verificado','Activa tu membresía y usa tu primer beneficio.','/driver/membership?pagar=1');
  end if;
 elsif old.status='pending' and new.status='rejected' then
  perform public.rp_notify(new.driver_id,'verification','Necesitamos otra captura',coalesce(new.admin_notes,'Sube una donde se lea tu nombre.'),'/driver/verify');
 end if;
 return new;
end; $$;

revoke all on function public.rp_notify_redemption(),public.rp_notify_payment(),public.rp_notify_verification() from public,anon,authenticated;

commit;
