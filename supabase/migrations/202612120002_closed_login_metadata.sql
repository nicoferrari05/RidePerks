-- Closing an account erases the name, phone and platform from its profile
-- (rp_close_profile). The login (auth.users) keeps its own copy of what was
-- typed at sign-up; lib/platform/account-closure.ts clears it when an account
-- closes. This clears it for accounts that were already closed. Safe to run
-- again, and it never touches an open account.
update auth.users as u
set raw_user_meta_data = '{}'::jsonb
from public.rp_profiles as p
where p.id = u.id
  and p.closed_at is not null
  and coalesce(u.raw_user_meta_data, '{}'::jsonb) <> '{}'::jsonb;
