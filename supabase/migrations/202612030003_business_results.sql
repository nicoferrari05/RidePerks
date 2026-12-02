-- Results for businesses: the optional purchase amount of a use, and new vs
-- returning drivers in Actividad.

-- The counter can note what the driver spent, right after confirming the use.
alter table public.rp_redemptions add column if not exists purchase_amount numeric(10,2);
do $$ begin
 if not exists (select 1 from pg_constraint where conname='rp_redemptions_purchase_amount_check') then
  alter table public.rp_redemptions add constraint rp_redemptions_purchase_amount_check
   check (purchase_amount is null or (purchase_amount>0 and purchase_amount<=100000));
 end if;
end $$;

-- p_actor for a business account; p_business + p_version for a PIN device.
-- It can be written (or corrected) for 30 minutes after the use.
create or replace function public.rp_set_purchase_amount(p_actor uuid,p_business uuid,p_version integer,p_token uuid,p_amount numeric)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.rp_redemptions; shop public.rp_businesses;
begin
 if p_amount is null or p_amount<=0 or p_amount>100000 then raise exception 'Escribe un monto mayor que cero.'; end if;
 select r1.* into r from public.rp_redemptions r1 join public.rp_qr_tokens q on q.id=r1.qr_token_id
  where q.token=p_token for update of r1;
 if r.id is null then raise exception 'No encontramos ese uso.'; end if;
 if p_actor is not null then
  if public.rp_business_role(p_actor,r.business_id) is null then raise exception 'No tienes acceso a este comercio.'; end if;
 else
  select * into shop from public.rp_businesses where id=p_business;
  if shop.id is null or shop.id<>r.business_id or not shop.is_active or shop.pin_hash is null or shop.pin_version is distinct from p_version then
   raise exception 'El PIN ya no es válido. Ingrésalo de nuevo.';
  end if;
 end if;
 if r.redeemed_at < now()-interval '30 minutes' then raise exception 'Ya no se puede anotar el monto de este uso.'; end if;
 update public.rp_redemptions set purchase_amount=round(p_amount,2) where id=r.id;
 return jsonb_build_object('purchase_amount',round(p_amount,2));
end; $$;

-- Same as before plus: drivers whose first use here falls in the period,
-- drivers who have come back (2+ uses here up to the end of the period), and
-- the purchase amounts the counter noted.
create or replace function public.rp_business_stats(p_actor uuid,p_business uuid,p_from timestamptz,p_until timestamptz) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if public.rp_business_role(p_actor,p_business) is distinct from 'owner' then raise exception 'No autorizado.'; end if;
 if p_from is null or p_until is null or p_until<=p_from or p_until-p_from>interval '366 days' then raise exception 'Período inválido.'; end if;
 with uses as (select * from public.rp_redemptions where business_id=p_business and redeemed_at>=p_from and redeemed_at<p_until),
 history as (
  select driver_id,min(redeemed_at) as first_at,count(*) as total from public.rp_redemptions
  where business_id=p_business and redeemed_at<p_until and driver_id in (select driver_id from uses)
  group by driver_id
 )
 select jsonb_build_object('uses',count(*),'drivers',count(distinct driver_id),'savings',coalesce(sum(savings_amount),0),'valued_uses',count(savings_amount),
 'new_drivers',(select count(*) from history where first_at>=p_from),
 'returning_drivers',(select count(*) from history where total>=2),
 'sales',coalesce(sum(purchase_amount),0),'sales_uses',count(purchase_amount),
 'top_benefit',(select benefit_title from uses group by benefit_id,benefit_title order by count(*) desc,benefit_title limit 1),
 'daily',coalesce((select jsonb_agg(d order by day) from (select (redeemed_at at time zone 'America/Panama')::date as day,count(*) as uses from uses group by 1) d),'[]'::jsonb)) into result from uses;
 return result;
end; $$;

revoke all on function public.rp_set_purchase_amount(uuid,uuid,integer,uuid,numeric) from public,anon,authenticated;
grant execute on function public.rp_set_purchase_amount(uuid,uuid,integer,uuid,numeric) to service_role;
revoke all on function public.rp_business_stats(uuid,uuid,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.rp_business_stats(uuid,uuid,timestamptz,timestamptz) to service_role;
