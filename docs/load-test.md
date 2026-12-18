# Load test (local only)

`scripts/loadtest/` runs the real production build and every migration on
this computer, with many simulated drivers, businesses and payments.
Nothing reaches production: every outside request from the Next server is
blocked (`net-guard.mjs`) and Yappy goes to a fake one.

## What runs

| Piece | Port | What it is |
| --- | --- | --- |
| Postgres 17 | 54329 | every file in `supabase/migrations/`, plus `prelude.sql` (roles, `auth`, `storage`) |
| PostgREST | 54330 | the REST API Supabase runs, pool of 15 (a small Supabase compute) |
| gateway | 54321 | Supabase's URL: `/rest/v1` → PostgREST; a fake Auth (`fake-auth.sql`: bcrypt cost 10, rotating refresh tokens, Supabase's per-IP limit on the token endpoint: bursts of 30, 150 per 5 minutes); Storage in memory; a fake Yappy |
| Next | 3600 | as production today (anon key for sign-in) |
| Next | 3601 | with `SUPABASE_SECRET_KEY` (IP forwarding to Supabase Auth) |

## How to run

Needs the Postgres 17 Windows binaries (EDB zip) and PostgREST's Windows
release in one folder (`pg/pgsql/bin`, `postgrest/postgrest.exe`):

```powershell
$env:LOADTEST_DIR = "<that folder>"
node scripts/loadtest/stack.mjs --build      # first time; later without --build
node scripts/loadtest/run.mjs                # or --only=login,refresh,peak,races,payments,sustained,cron
```

`stack.mjs` rebuilds the database and seeds 600 drivers (80% with a
membership) and 20 businesses, each with a PIN and one benefit of each
savings kind. `run.mjs` prints PASS/FAIL per check and a latency table, and
writes `results.json` in the folder.

## Results (December 18, 2026)

| Check | Result |
| --- | --- |
| 100 sign-ins at once, as production runs today | 30 got in; Supabase saw one IP (Vercel's). Fixed: the rest now hear "busy", not "wrong password" |
| 100 sign-ins at once, with IP forwarding | 100/100 |
| 75 token refreshes at once, today | 30 renewed; the rest used to get a 401, which signs the app out. Fixed: 503, the app keeps the session and retries |
| 75 token refreshes, with IP forwarding | 75/75 |
| 60 sign-ins from one shared IP (CGNAT, one Wi-Fi) | 30/60: Supabase's own per-IP burst; raise it in Authentication → Rate Limits |
| 100 drivers × 4 benefit uses, 100 at once (owner or PIN confirms) | 400/400 in 10 s |
| 300 drivers active for 90 s | 2,345 benefit uses, 0 failures |
| One QR confirmed by 12 counters at once | exactly 1 |
| 100 Yappy payments at once, then 130 notices (30 repeated) | every payment counted once; 75 monthly +30 days, 25 annual +365 |
| Forged payment notice | refused (401) |
| Actividad's total vs our own arithmetic | exact to the cent for 300 drivers |
| Daily job: 250 memberships ending, 150 ended | 400 notices in 0.66 s; a second run sends none |

Latency on this computer (p95, 100 at once): home 1.1 s, other screens
0.3–0.6 s. A small Supabase compute is slower; read latencies as relative.

**Open:** the Next server crashed natively three times on Windows during
long runs (exit 0xC0000409, no JavaScript error, no Node report). Vercel
runs Linux; not seen there.

## Production setting this needs

Sign-in and session refresh go from Vercel to Supabase Auth, so without
forwarding every driver counts against Vercel's few IPs. To turn it on:

1. Supabase → Settings → API Keys: create a secret key (`sb_secret_…`).
2. Supabase → Authentication → Rate Limits: turn on "Enable IP address
   forwarding", and raise the sign-in/token limit per IP.
3. Vercel → Environment Variables: `SUPABASE_SECRET_KEY` = that key
   (Production), then redeploy.

Until then the code falls back to the anon key, as before
(`createAuthGatewayClient` in `lib/platform/supabase.ts`).
