-- Push notifications for the phone apps (RidePerks and RidePerks Comercios),
-- decided December 3, 2026 (store guideline 4.2 and the to-do list).
--
--  * rp_push_tokens: one row per phone that allowed notifications (an Expo
--    push token), tied to the signed-in account. A token moves to the new
--    account when someone else signs in on the same phone, and is deleted
--    on sign-out, account closure, or when Expo says the app was removed.
--  * rp_notifications.pushed_at: when the server sent (or skipped) the
--    push for that notification. Everything already in the table is marked
--    as sent, so nothing old is pushed when this goes live.
--  * rp_claim_push(limit): hands the server the notifications still
--    waiting, marking them in the same step so two servers never send the
--    same one. Anything older than an hour is marked and skipped: a late
--    push is worse than none.
--
-- The notifications themselves are still written by the same triggers and
-- announcements; the server sends the pushes right after the action that
-- created them. Additive and idempotent. Apply before deploying the code.
begin;

create table if not exists public.rp_push_tokens(
 token text primary key check(token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{8,200}\]$'),
 user_id uuid not null references public.rp_profiles(id) on delete cascade,
 app text not null check(app in ('driver','business')),
 platform text not null check(platform in ('ios','android')),
 created_at timestamptz not null default now(),
 last_seen_at timestamptz not null default now()
);
create index if not exists rp_push_tokens_user on public.rp_push_tokens(user_id);

alter table public.rp_push_tokens enable row level security;
revoke all on public.rp_push_tokens from public,anon,authenticated;
grant all on public.rp_push_tokens to service_role;

alter table public.rp_notifications add column if not exists pushed_at timestamptz;
update public.rp_notifications set pushed_at=created_at where pushed_at is null;
create index if not exists rp_notifications_unpushed
 on public.rp_notifications(created_at) where pushed_at is null;

create or replace function public.rp_claim_push(p_limit integer default 500)
returns table(id uuid,user_id uuid,kind text,title text,body text,href text)
language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
begin
 update public.rp_notifications n set pushed_at=now()
 where n.pushed_at is null and n.created_at < now()-interval '1 hour';
 return query
 update public.rp_notifications n set pushed_at=now()
 where n.id in (
  select x.id from public.rp_notifications x
  where x.pushed_at is null
  order by x.created_at
  limit greatest(1,least(coalesce(p_limit,500),2000))
  for update skip locked)
 returning n.id,n.user_id,n.kind,n.title,n.body,n.href;
end; $$;
revoke all on function public.rp_claim_push(integer) from public,anon,authenticated;
grant execute on function public.rp_claim_push(integer) to service_role;

commit;
