-- Percentage savings from the real price (December 19, 2026, the user's
-- correction of 202612180001): RidePerks records the real price the
-- business gives it, and a percentage's saving is that price × p / 100, at
-- most the cap, fixed on the benefit like every other kind. Neither the
-- driver nor the counter notes anything for it: the driver's "¿Cuánto
-- pagaste?" step (rp_driver_set_paid) and the per-use percentage trigger
-- are removed. The counter's purchase amount (rp_set_purchase_amount) stays,
-- only for the business's sales figures, as before December 18.
--
-- Uses keep the saving their benefit had when they were confirmed
-- (rp_redemptions.savings_amount, copied by the confirm functions).

create or replace function public.rp_benefit_savings() returns trigger language plpgsql set search_path='' as $$
begin
 if new.savings_kind is null then return new; end if;
 if new.savings_kind='amount' then
  if new.savings_amount is null or new.savings_amount<=0 then raise exception 'Escribe cuánto se descuenta, en dólares.'; end if;
  new.special_price:=null; new.savings_percent:=null; new.savings_cap:=null;
 elsif new.savings_kind='free' then
  if new.regular_price is null then raise exception 'Escribe el precio regular de lo que se regala.'; end if;
  new.savings_amount:=new.regular_price; new.special_price:=null; new.savings_percent:=null; new.savings_cap:=null;
 elsif new.savings_kind='price' then
  if new.regular_price is null or new.special_price is null or new.special_price>=new.regular_price then
   raise exception 'El precio con el beneficio debe ser menor que el regular.';
  end if;
  new.savings_amount:=new.regular_price-new.special_price; new.savings_percent:=null; new.savings_cap:=null;
 elsif new.savings_kind='percent' then
  if new.savings_percent is null then raise exception 'Escribe el porcentaje de descuento.'; end if;
  if new.regular_price is null then raise exception 'Escribe el precio regular, sin el descuento.'; end if;
  new.savings_amount:=round(new.regular_price*new.savings_percent/100,2);
  if new.savings_cap is not null and new.savings_amount>new.savings_cap then new.savings_amount:=new.savings_cap; end if;
  new.special_price:=null;
 end if;
 -- Any other kind is refused by rp_benefits_savings_kind_check.
 return new;
end; $$;

-- A percentage benefit saved without a real price (none in production on
-- December 19, 2026) goes back to no kind, so an admin sets it again.
update public.rp_benefits set savings_kind=null, savings_amount=null
 where savings_kind='percent' and regular_price is null;
-- The others get their saving from the real price now.
update public.rp_benefits set savings_kind='percent' where savings_kind='percent';

drop trigger if exists rp_redemption_savings on public.rp_redemptions;
drop function if exists public.rp_redemption_savings();
drop function if exists public.rp_driver_set_paid(uuid,uuid,numeric);
drop function if exists public.rp_percent_savings(numeric,numeric,numeric);

-- A percentage use left without a saving takes its benefit's.
update public.rp_redemptions r set savings_amount=b.savings_amount
 from public.rp_benefits b
 where r.benefit_id=b.id and r.savings_amount is null and r.savings_percent is not null
   and b.savings_amount is not null;

-- rp_redemptions.savings_percent, savings_cap and driver_paid stay (unused
-- since December 19, 2026), so nothing already written is lost.

create or replace function public.rp_driver_savings(p_driver uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 with m as (select (date_trunc('month',now() at time zone 'America/Panama') at time zone 'America/Panama') as start)
 select jsonb_build_object(
  'month_total',coalesce(sum(r.savings_amount) filter (where r.redeemed_at>=m.start),0),
  'month_count',count(*) filter (where r.redeemed_at>=m.start),
  'total',coalesce(sum(r.savings_amount),0),
  'count',count(*))
 from public.rp_redemptions r cross join m
 where r.driver_id=p_driver and r.redeemed_at<=now();
$$;
revoke all on function public.rp_driver_savings(uuid) from public,anon,authenticated;
grant execute on function public.rp_driver_savings(uuid) to service_role;
