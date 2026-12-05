-- Business stats in /admin/metrics (issue #56): an expenses ledger the admin
-- fills by hand, and one function with month-by-month revenue, expenses, new
-- paying drivers (for the CAC), driver savings, merchant sales and renewals.
-- Additive and idempotent. Apply in production before deploying the code.
begin;

create table if not exists public.rp_expenses (
 id uuid primary key default gen_random_uuid(),
 spent_on date not null check (spent_on >= date '2026-01-01'),
 amount_cents integer not null check (amount_cents > 0 and amount_cents <= 100000000),
 category text not null check (category in ('marketing','infraestructura','legal','diseno','otros')),
 description text not null check (length(trim(description)) between 2 and 200),
 created_by uuid references public.rp_profiles(id),
 created_at timestamptz not null default now()
);
alter table public.rp_expenses enable row level security;
revoke all on public.rp_expenses from public,anon,authenticated;
grant all on public.rp_expenses to service_role;
create index if not exists rp_expenses_spent_on on public.rp_expenses(spent_on desc);

-- Only a named admin adds or deletes an expense, and both are audited.
create or replace function public.rp_add_expense(p_admin uuid,p_spent_on date,p_amount_cents integer,p_category text,p_description text)
returns uuid language plpgsql security definer set search_path='' as $$
declare saved uuid;
begin
 if not exists(select 1 from public.rp_admin_users where user_id=p_admin and is_active) then raise exception 'Identifica tu cuenta de administrador.'; end if;
 if p_spent_on is null or p_spent_on>(now() at time zone 'America/Panama')::date then raise exception 'La fecha del gasto no puede ser futura.'; end if;
 insert into public.rp_expenses(spent_on,amount_cents,category,description,created_by)
 values(p_spent_on,p_amount_cents,p_category,trim(p_description),p_admin) returning id into saved;
 insert into public.rp_admin_audit(action,subject_id,actor_id,detail)
 values('expense.add',saved,p_admin,jsonb_build_object('spent_on',p_spent_on,'amount_cents',p_amount_cents,'category',p_category));
 return saved;
end; $$;

create or replace function public.rp_delete_expense(p_admin uuid,p_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare e public.rp_expenses;
begin
 if not exists(select 1 from public.rp_admin_users where user_id=p_admin and is_active) then raise exception 'Identifica tu cuenta de administrador.'; end if;
 delete from public.rp_expenses where id=p_id returning * into e;
 if e.id is null then raise exception 'Ese gasto ya no existe.'; end if;
 insert into public.rp_admin_audit(action,subject_id,actor_id,detail)
 values('expense.delete',e.id,p_admin,jsonb_build_object('spent_on',e.spent_on,'amount_cents',e.amount_cents,'category',e.category,'description',e.description));
end; $$;

-- Months are Panama months, newest first. Revenue is what Yappy collected
-- (paid orders, manual credits included); the page takes ITBMS out. Uses at
-- test businesses don't count, as in rp_monthly_stats. A paid period counts
-- for renewal once it ended at least 7 days ago: it renewed if the same
-- driver paid again after it and before those 7 days ran out.
create or replace function public.rp_admin_business_stats(p_months integer default 6)
returns jsonb language sql stable security definer set search_path='' as $$
 with n as (
  select least(greatest(coalesce(p_months,6),1),24) as months,
   date_trunc('month',now() at time zone 'America/Panama') as this_month
 ), bounds as (
  select (n.this_month-make_interval(months=>g))::date as month,
   ((n.this_month-make_interval(months=>g)) at time zone 'America/Panama') as a,
   ((n.this_month-make_interval(months=>g-1)) at time zone 'America/Panama') as b
  from n,generate_series(0,n.months-1) as g
 ), paid as (
  select * from public.rp_payment_orders where status='paid' and paid_at is not null
 ), first_paid as (
  select driver_id,min(paid_at) as first_at from paid group by driver_id
 ), uses as (
  select r.* from public.rp_redemptions r
  where not exists(select 1 from public.rp_businesses t where t.id=r.business_id and t.is_test)
 ), due as (
  select o.*,exists(select 1 from paid p where p.driver_id=o.driver_id and p.id<>o.id
    and p.paid_at>o.paid_at and p.paid_at<o.period_end+interval '7 days') as renewed
  from paid o where o.period_end is not null and o.period_end+interval '7 days'<=now()
 )
 select jsonb_build_object(
  'months',(select coalesce(jsonb_agg(jsonb_build_object(
    'month',to_char(x.month,'YYYY-MM'),
    'revenue_cents',(select coalesce(sum(amount_cents),0) from paid where paid_at>=x.a and paid_at<x.b),
    'payments',(select count(*) from paid where paid_at>=x.a and paid_at<x.b),
    'expenses_cents',(select coalesce(sum(amount_cents),0) from public.rp_expenses e where e.spent_on>=x.month and e.spent_on<(x.month+interval '1 month')::date),
    'marketing_cents',(select coalesce(sum(amount_cents),0) from public.rp_expenses e where e.category='marketing' and e.spent_on>=x.month and e.spent_on<(x.month+interval '1 month')::date),
    'new_paying',(select count(*) from first_paid where first_at>=x.a and first_at<x.b),
    'uses',(select count(*) from uses where redeemed_at>=x.a and redeemed_at<x.b),
    'savings',(select coalesce(sum(savings_amount),0) from uses where redeemed_at>=x.a and redeemed_at<x.b),
    'sales',(select coalesce(sum(purchase_amount),0) from uses where redeemed_at>=x.a and redeemed_at<x.b),
    'sales_uses',(select count(*) from uses where purchase_amount is not null and redeemed_at>=x.a and redeemed_at<x.b),
    'due_monthly',(select count(*) from due where plan='monthly' and period_end>=x.a and period_end<x.b),
    'renewed_monthly',(select count(*) from due where renewed and plan='monthly' and period_end>=x.a and period_end<x.b),
    'due_annual',(select count(*) from due where plan='annual' and period_end>=x.a and period_end<x.b),
    'renewed_annual',(select count(*) from due where renewed and plan='annual' and period_end>=x.a and period_end<x.b)
   ) order by x.month desc),'[]'::jsonb) from bounds x),
  'savings_total',(select coalesce(sum(savings_amount),0) from uses),
  'savers',(select count(distinct driver_id) from uses where coalesce(savings_amount,0)>0),
  'sales_total',(select coalesce(sum(purchase_amount),0) from uses),
  'sales_uses_total',(select count(*) from uses where purchase_amount is not null),
  'uses_total',(select count(*) from uses)
 );
$$;

revoke all on function public.rp_add_expense(uuid,date,integer,text,text),public.rp_delete_expense(uuid,uuid),public.rp_admin_business_stats(integer) from public,anon,authenticated;
grant execute on function public.rp_add_expense(uuid,date,integer,text,text),public.rp_delete_expense(uuid,uuid),public.rp_admin_business_stats(integer) to service_role;

commit;
