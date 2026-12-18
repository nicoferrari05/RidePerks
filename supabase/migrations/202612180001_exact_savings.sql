-- Exact savings per use (December 18, 2026, the user's request: the money
-- saved in Actividad must be exact). Every benefit says how its saving is
-- worked out (lib/platform/savings.ts has the same rules for the forms):
--   amount   a fixed discount in dollars   saving = savings_amount
--   free     something free                saving = regular_price
--   price    a special price               saving = regular_price - special_price
--   percent  a percentage                  saving = paid × p / (100 - p), at most the cap
-- A percentage depends on the purchase: the use gets its saving when the
-- counter notes what the driver paid (rp_set_purchase_amount, unchanged) or
-- the driver writes it (rp_driver_set_paid). Until then it has no saving
-- (null), never a guess. Existing benefits with a fixed saving become
-- "amount"; the others keep no kind until an admin sets one.

alter table public.rp_benefits
  add column if not exists savings_kind text,
  add column if not exists regular_price numeric(10,2),
  add column if not exists special_price numeric(10,2),
  add column if not exists savings_percent numeric(5,2),
  add column if not exists savings_cap numeric(10,2);

do $$ begin
 if not exists (select 1 from pg_constraint where conname='rp_benefits_savings_kind_check') then
  alter table public.rp_benefits add constraint rp_benefits_savings_kind_check
   check (savings_kind is null or savings_kind in ('amount','free','price','percent'));
  alter table public.rp_benefits add constraint rp_benefits_savings_values_check
   check ((regular_price is null or (regular_price>0 and regular_price<=100000))
     and (special_price is null or (special_price>=0 and special_price<=100000))
     and (savings_percent is null or (savings_percent>0 and savings_percent<100))
     and (savings_cap is null or (savings_cap>0 and savings_cap<=100000)));
 end if;
end $$;

update public.rp_benefits set savings_kind='amount'
 where savings_kind is null and savings_amount is not null and savings_amount>0;

-- Keeps each benefit's numbers consistent with its kind, whoever writes it.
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
  new.savings_amount:=null; new.regular_price:=null; new.special_price:=null;
 end if;
 -- Any other kind is refused by rp_benefits_savings_kind_check.
 return new;
end; $$;
drop trigger if exists rp_benefit_savings on public.rp_benefits;
create trigger rp_benefit_savings before insert or update on public.rp_benefits
 for each row execute function public.rp_benefit_savings();

create or replace function public.rp_percent_savings(p_paid numeric,p_percent numeric,p_cap numeric)
returns numeric language sql immutable set search_path='' as $$
 select case when p_paid is null or p_percent is null or p_percent<=0 or p_percent>=100 then null
  else least(round(p_paid*p_percent/(100-p_percent),2),coalesce(p_cap,round(p_paid*p_percent/(100-p_percent),2))) end;
$$;

-- Each use keeps the percentage and cap it was redeemed with (a later edit of
-- the benefit never changes past savings), and the amount the driver wrote.
alter table public.rp_redemptions
  add column if not exists savings_percent numeric(5,2),
  add column if not exists savings_cap numeric(10,2),
  add column if not exists driver_paid numeric(10,2);
do $$ begin
 if not exists (select 1 from pg_constraint where conname='rp_redemptions_driver_paid_check') then
  alter table public.rp_redemptions add constraint rp_redemptions_driver_paid_check
   check (driver_paid is null or (driver_paid>0 and driver_paid<=100000));
 end if;
end $$;

create or replace function public.rp_redemption_savings() returns trigger language plpgsql set search_path='' as $$
declare b public.rp_benefits;
begin
 if tg_op='INSERT' then
  select * into b from public.rp_benefits where id=new.benefit_id;
  if b.savings_kind='percent' then
   new.savings_percent:=b.savings_percent; new.savings_cap:=b.savings_cap;
  end if;
 end if;
 if new.savings_percent is not null then
  new.savings_amount:=public.rp_percent_savings(coalesce(new.purchase_amount,new.driver_paid),new.savings_percent,new.savings_cap);
 end if;
 return new;
end; $$;
drop trigger if exists rp_redemption_savings on public.rp_redemptions;
create trigger rp_redemption_savings before insert or update of purchase_amount,driver_paid on public.rp_redemptions
 for each row execute function public.rp_redemption_savings();

-- The driver writes what they paid for a percentage use, within 30 days,
-- unless the counter already noted it (the counter's amount wins).
create or replace function public.rp_driver_set_paid(p_driver uuid,p_redemption uuid,p_amount numeric)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.rp_redemptions;
begin
 if p_amount is null or p_amount<=0 or p_amount>100000 then raise exception 'Escribe cuánto pagaste.'; end if;
 select * into r from public.rp_redemptions where id=p_redemption and driver_id=p_driver for update;
 if r.id is null then raise exception 'No encontramos ese uso.'; end if;
 if r.savings_percent is null then raise exception 'El ahorro de este uso ya está calculado.'; end if;
 if r.purchase_amount is not null then raise exception 'El comercio ya anotó el monto de esta compra.'; end if;
 if r.redeemed_at<now()-interval '30 days' then raise exception 'Ya no se puede anotar el monto de este uso.'; end if;
 update public.rp_redemptions set driver_paid=round(p_amount,2) where id=r.id returning * into r;
 return jsonb_build_object('savings_amount',r.savings_amount,'paid',r.driver_paid);
end; $$;

-- A driver's savings this month (Panama) and in total, in one exact sum.
create or replace function public.rp_driver_savings(p_driver uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 with m as (select (date_trunc('month',now() at time zone 'America/Panama') at time zone 'America/Panama') as start)
 select jsonb_build_object(
  'month_total',coalesce(sum(r.savings_amount) filter (where r.redeemed_at>=m.start),0),
  'month_count',count(*) filter (where r.redeemed_at>=m.start),
  'total',coalesce(sum(r.savings_amount),0),
  'count',count(*),
  'missing',count(*) filter (where r.savings_amount is null and r.savings_percent is not null
    and r.redeemed_at>=now()-interval '30 days'))
 from public.rp_redemptions r cross join m
 where r.driver_id=p_driver and r.redeemed_at<=now();
$$;

-- Approving a merchant's proposal now carries the saving's kind and values.
create or replace function public.rp_review_benefit(p_admin uuid,p_revision uuid,p_approve boolean,p_notes text) returns void language plpgsql security definer set search_path='' as $$
declare r public.rp_benefit_revisions; v jsonb; saved uuid;
begin
 if not exists(select 1 from public.rp_admin_users where user_id=p_admin and is_active) then raise exception 'Identifica tu cuenta de administrador.'; end if;
 select * into r from public.rp_benefit_revisions where id=p_revision for update;
 if r.id is null or r.status<>'pending' then raise exception 'Esta propuesta ya no está pendiente.'; end if;
 if not p_approve and length(trim(coalesce(p_notes,'')))<3 then raise exception 'Explica qué debe corregir el comercio.'; end if;
 if p_approve then
 v:=r.payload;
 if r.benefit_id is null then
 insert into public.rp_benefits(business_id,title,description,discount_label,terms,category,savings_kind,savings_amount,regular_price,special_price,savings_percent,savings_cap,monthly_limit,valid_from,valid_until,is_active)
 values(r.business_id,v->>'title',v->>'description',v->>'discount_label',v->>'terms',v->>'category',nullif(v->>'savings_kind',''),nullif(v->>'savings_amount','')::numeric,nullif(v->>'regular_price','')::numeric,nullif(v->>'special_price','')::numeric,nullif(v->>'savings_percent','')::numeric,nullif(v->>'savings_cap','')::numeric,nullif(v->>'monthly_limit','')::integer,nullif(v->>'valid_from','')::date,nullif(v->>'valid_until','')::date,true) returning id into saved;
 else
 update public.rp_benefits set title=v->>'title',description=v->>'description',discount_label=v->>'discount_label',terms=v->>'terms',category=v->>'category',
  savings_kind=coalesce(nullif(v->>'savings_kind',''),savings_kind),savings_amount=nullif(v->>'savings_amount','')::numeric,regular_price=nullif(v->>'regular_price','')::numeric,special_price=nullif(v->>'special_price','')::numeric,savings_percent=nullif(v->>'savings_percent','')::numeric,savings_cap=nullif(v->>'savings_cap','')::numeric,
  monthly_limit=nullif(v->>'monthly_limit','')::integer,valid_from=nullif(v->>'valid_from','')::date,valid_until=nullif(v->>'valid_until','')::date where id=r.benefit_id and business_id=r.business_id returning id into saved;
 if saved is null then raise exception 'Beneficio inexistente.'; end if;
 end if;
 update public.rp_benefit_revisions set status='approved',benefit_id=saved,reviewed_by=p_admin,reviewed_at=now(),review_notes=left(p_notes,1000) where id=r.id;
 else update public.rp_benefit_revisions set status='returned',reviewed_by=p_admin,reviewed_at=now(),review_notes=left(p_notes,1000) where id=r.id;
 end if;
 insert into public.rp_admin_audit(action,subject_id,actor_id,detail) values('benefit.review',r.id,p_admin,jsonb_build_object('approved',p_approve,'notes',left(p_notes,1000)));
end; $$;

revoke all on function public.rp_driver_set_paid(uuid,uuid,numeric) from public,anon,authenticated;
grant execute on function public.rp_driver_set_paid(uuid,uuid,numeric) to service_role;
revoke all on function public.rp_driver_savings(uuid) from public,anon,authenticated;
grant execute on function public.rp_driver_savings(uuid) to service_role;
revoke all on function public.rp_review_benefit(uuid,uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.rp_review_benefit(uuid,uuid,boolean,text) to service_role;
revoke all on function public.rp_percent_savings(numeric,numeric,numeric) from public,anon,authenticated;
grant execute on function public.rp_percent_savings(numeric,numeric,numeric) to service_role;
