-- Admin tools: alerts (usage that looks like a shared account, verification
-- images sent by more than one driver) and the paid orders to invoice.

-- SHA-256 of the uploaded file (set by the server on upload). It only matches
-- byte-identical files; older rows stay null.
alter table public.rp_verifications add column if not exists photo_sha256 text;
do $$ begin
 if not exists (select 1 from pg_constraint where conname='rp_verifications_photo_sha256_check') then
  alter table public.rp_verifications add constraint rp_verifications_photo_sha256_check
   check (photo_sha256 is null or photo_sha256 ~ '^[0-9a-f]{64}$');
 end if;
end $$;
create index if not exists rp_verifications_photo_sha256 on public.rp_verifications(photo_sha256) where photo_sha256 is not null;

-- Last p_days days:
--  busy_days: a driver with 5+ uses on one Panama day;
--  quick_hops: two uses by one driver at different businesses less than 10
--    minutes apart (hard to do in person);
--  shared_photos: the same verification file sent by different drivers.
create or replace function public.rp_admin_alerts(p_days integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare since timestamptz := now()-make_interval(days=>least(greatest(coalesce(p_days,30),1),90));
begin
 return jsonb_build_object(
  'busy_days',coalesce((select jsonb_agg(x order by x.uses desc,x.day desc) from (
    select r.driver_id,p.full_name,(r.redeemed_at at time zone 'America/Panama')::date as day,
     count(*) as uses,count(distinct r.business_id) as businesses
    from public.rp_redemptions r join public.rp_profiles p on p.id=r.driver_id
    where r.redeemed_at>=since
    group by r.driver_id,p.full_name,3 having count(*)>=5
    order by 4 desc,3 desc limit 50) x),'[]'::jsonb),
  'quick_hops',coalesce((select jsonb_agg(x order by x.at desc) from (
    select h.driver_id,p.full_name,h.redeemed_at as at,h.prev_business as from_business,h.business_name as to_business,
     round(extract(epoch from h.redeemed_at-h.prev_at)/60)::integer as minutes
    from (
     select r.driver_id,r.redeemed_at,r.business_id,r.business_name,
      lag(r.business_id) over w as prev_id,lag(r.business_name) over w as prev_business,lag(r.redeemed_at) over w as prev_at
     from public.rp_redemptions r where r.redeemed_at>=since
     window w as (partition by r.driver_id order by r.redeemed_at)
    ) h join public.rp_profiles p on p.id=h.driver_id
    where h.prev_id is not null and h.prev_id<>h.business_id and h.redeemed_at-h.prev_at<interval '10 minutes'
    order by h.redeemed_at desc limit 50) x),'[]'::jsonb),
  'shared_photos',coalesce((select jsonb_agg(x order by x.last_at desc) from (
    select v.photo_sha256 as hash,count(distinct v.driver_id) as drivers,max(v.created_at) as last_at,
     jsonb_agg(distinct jsonb_build_object('id',v.driver_id,'name',p.full_name,'status',p.status)) as people
    from public.rp_verifications v join public.rp_profiles p on p.id=v.driver_id
    where v.photo_sha256 is not null
    group by v.photo_sha256 having count(distinct v.driver_id)>1
    order by 3 desc limit 50) x),'[]'::jsonb)
 );
end; $$;

revoke all on function public.rp_admin_alerts(integer) from public,anon,authenticated;
grant execute on function public.rp_admin_alerts(integer) to service_role;

-- Pagos → Resumen para facturar: the paid orders of one Panama month with
-- what an invoice needs (name and email of the driver).
create or replace function public.rp_admin_paid_orders(p_month date) returns jsonb
language plpgsql security definer set search_path='' as $$
declare since timestamptz := (date_trunc('month',p_month)::timestamp at time zone 'America/Panama');
begin
 if p_month is null then raise exception 'Mes inválido.'; end if;
 return coalesce((select jsonb_agg(x order by x.paid_at) from (
  select o.id,o.paid_at,o.plan,o.amount_cents,o.transaction_id,p.full_name,u.email
  from public.rp_payment_orders o
  join public.rp_profiles p on p.id=o.driver_id
  left join auth.users u on u.id=o.driver_id
  where o.status='paid' and o.paid_at>=since and o.paid_at<since+interval '1 month'
 ) x),'[]'::jsonb);
end; $$;

revoke all on function public.rp_admin_paid_orders(date) from public,anon,authenticated;
grant execute on function public.rp_admin_paid_orders(date) to service_role;
