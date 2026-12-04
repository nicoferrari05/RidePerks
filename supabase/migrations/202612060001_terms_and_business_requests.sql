-- Two small changes (December 4, 2026). Apply in production before pushing
-- the code that uses them.
--
-- 1) Accepted legal version (issue #29). Sign-up already requires the
--    terms and privacy checkbox; now each account keeps which versions it
--    accepted and when (lib/platform/legal.ts, set by createAccount in
--    lib/platform/signup-core.ts). Accounts created before this stay null:
--    they accepted the version in force on their sign-up date.
alter table public.rp_profiles add column if not exists terms_version text;
alter table public.rp_profiles add column if not exists privacy_version text;
alter table public.rp_profiles add column if not exists legal_accepted_at timestamptz;

-- 2) "¿Falta un comercio?" (issue #12). A driver's request for a business
--    goes to admin → Ayuda as topic 'suggest' ("Comercio pedido").
alter table public.rp_support_requests drop constraint if exists rp_support_requests_topic_check;
alter table public.rp_support_requests
  add constraint rp_support_requests_topic_check
  check (topic in ('benefit','account','privacy','delete','suggest'));
