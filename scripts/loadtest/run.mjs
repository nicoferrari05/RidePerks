// Load and race tests against the local stack (scripts/loadtest/stack.mjs).
//   LOADTEST_DIR=… node scripts/loadtest/run.mjs [--only=peak,payments]
// Every number here comes from this computer; Supabase's smallest computes
// are slower, so read latencies as relative, and limits/races as absolute.
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { join } from "node:path";
import { percentSavings } from "../../lib/platform/savings.ts";

const DIR = process.env.LOADTEST_DIR;
const S = JSON.parse(readFileSync(join(DIR, "stack.json"), "utf8"));
const TODAY = "http://127.0.0.1:3600"; // as production runs today
const FIXED = "http://127.0.0.1:3601"; // with SUPABASE_SECRET_KEY (IP forwarding)
const only = (process.argv.find((a) => a.startsWith("--only=")) || "").slice(7).split(",").filter(Boolean);
const results = [];

// ---------- helpers
function psql(sql) {
  const r = spawnSync(join(DIR, "pg", "pgsql", "bin", "psql.exe"), ["-h", "127.0.0.1", "-p", "54329", "-U", "postgres", "-d", "rp_load", "-At", "-c", sql], { encoding: "utf8", env: { ...process.env, PGCLIENTENCODING: "UTF8" } });
  if (r.status !== 0) throw new Error(r.stderr);
  return r.stdout.trim();
}
let ipSeq = 0;
const freshIp = () => `10.${(++ipSeq >> 16) & 255}.${(ipSeq >> 8) & 255}.${ipSeq & 255}`;
class Meter {
  constructor(name) {
    this.name = name;
    this.ms = [];
    this.status = {};
    this.errors = {};
    this.started = Date.now();
  }
  add(r) {
    this.ms.push(r.ms);
    this.status[r.status] = (this.status[r.status] || 0) + 1;
    if (r.status >= 400) {
      const m = (r.json && (r.json.error || r.json.message)) || r.text?.slice(0, 80) || "?";
      this.errors[r.status + " " + m] = (this.errors[r.status + " " + m] || 0) + 1;
    }
  }
  summary() {
    const s = [...this.ms].sort((a, b) => a - b);
    const p = (q) => (s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(q * s.length))]) : 0);
    const ok = Object.entries(this.status).filter(([k]) => k < 400).reduce((a, [, v]) => a + v, 0);
    const secs = (Date.now() - this.started) / 1000;
    return { name: this.name, requests: s.length, ok, failed: s.length - ok, p50: p(0.5), p95: p(0.95), p99: p(0.99), max: p(1), rps: Math.round((s.length / secs) * 10) / 10, errors: this.errors };
  }
}
const meters = {};
const meter = (n) => (meters[n] ||= new Meter(n));
async function call(base, method, path, { token, body, ip, headers = {}, name } = {}) {
  const t = performance.now();
  let status = 0, json = null, text = "";
  try {
    const res = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json", "x-forwarded-for": ip || "10.99.0.1", ...(token ? { Authorization: "Bearer " + token } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });
    status = res.status;
    text = await res.text();
    try {
      json = JSON.parse(text);
    } catch {}
  } catch (e) {
    status = 599;
    text = String(e.name || e);
  }
  const r = { status, json, text, ms: performance.now() - t };
  meter(name || method + " " + path.replace(/[0-9a-f-]{36}|[0-9a-f]{14}/g, ":id")).add(r);
  return r;
}
async function pool(items, n, job) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const k = i++;
      out[k] = await job(items[k], k);
    }
  }));
  return out;
}
const resetLimits = async () => {
  await fetch("http://127.0.0.1:54321/__reset-limits");
  psql("delete from rp_rate_limits");
};
const login = (base, email, ip, business = false, name) =>
  call(base, "POST", "/api/app/auth/login", { ip, name, body: { email, password: S.password, audience: business ? "business" : "driver", app: business ? "business" : "driver" } });
function record(name, verdict, detail) {
  results.push({ name, verdict, detail });
  console.log((verdict ? "PASS " : "FAIL ") + name + " — " + detail);
}
const want = (n) => !only.length || only.includes(n);

// Shop i's benefits, in the order the stack seeded them.
const benefitRule = (i) => ({
  amount: 3 + (i % 5),
  free: 8 + (i % 7),
  price: 9.5,
  percent: { p: 10 + (i % 3) * 5, cap: i % 2 ? 6 : null },
});
const paidDrivers = S.drivers.filter((d) => d.paid);
const unpaidDrivers = S.drivers.filter((d) => !d.paid);
// driver id -> cents saved, from our own arithmetic, on top of what earlier
// runs on the same stack left in the database.
const expected = new Map(
  psql("select driver_id, round(sum(savings_amount)*100)::int from rp_redemptions where savings_amount is not null group by 1")
    .split(/\r?\n/).filter(Boolean).map((l) => l.split("|")).map(([id, c]) => [id, Number(c)]),
);
const touched = new Set(); // drivers this run used benefits for
const addSaving = (id, cents) => (touched.add(id), expected.set(id, (expected.get(id) || 0) + cents));

// ---------- 1. Sign-in storm, as production runs today
if (want("login")) {
  await resetLimits();
  const group = paidDrivers.slice(0, 100);
  const today = await Promise.all(group.map((d) => login(TODAY, d.email, freshIp(), false, "login storm (today)")));
  const okToday = today.filter((r) => r.status === 200).length;
  // Without the secret key Supabase sees one IP (Vercel's) and lets ~30
  // through; the others must hear "busy, try again", never "wrong password".
  const misled = today.filter((r) => r.status === 401).length;
  record("100 sign-ins at once, without the secret key: nobody told their password is wrong", misled === 0, `${okToday}/100 signed in; the rest got: ${JSON.stringify(meter("login storm (today)").summary().errors)}`);
  await resetLimits();
  const fixed = await Promise.all(paidDrivers.slice(100, 200).map((d) => login(FIXED, d.email, freshIp(), false, "login storm (fix)")));
  const okFixed = fixed.filter((r) => r.status === 200).length;
  record("100 sign-ins at once, with IP forwarding", okFixed === 100, `${okFixed}/100 signed in, p95 ${meter("login storm (fix)").summary().p95} ms`);
  // A carrier's CGNAT: 60 drivers behind one public IP within minutes.
  await resetLimits();
  const shared = await Promise.all(paidDrivers.slice(200, 260).map((d) => login(FIXED, d.email, "200.46.1.1", false, "login same IP")));
  const okShared = shared.filter((r) => r.status === 200).length;
  // Our own limit is 100 per IP per 10 min; Supabase's token endpoint still
  // allows bursts of 30 per IP (raise it in Authentication → Rate Limits).
  record("60 sign-ins from one shared carrier IP", okShared === 60, `${okShared}/60 signed in; the rest: ${JSON.stringify(meter("login same IP").summary().errors)}`);
  // Wrong passwords are refused without locking out the right ones.
  await resetLimits();
  const wrong = await Promise.all(paidDrivers.slice(0, 20).map((d) => call(FIXED, "POST", "/api/app/auth/login", { ip: freshIp(), name: "login wrong password", body: { email: d.email, password: "incorrecta", audience: "driver", app: "driver" } })));
  record("wrong passwords are refused", wrong.every((r) => r.status === 401), `${wrong.filter((r) => r.status === 401).length}/20 got 401`);
}

// Sessions for the rest of the tests (on the fixed server, no limit noise).
await resetLimits();
const sessions = new Map();
async function sessionFor(d, business = false) {
  if (sessions.has(d.id)) return sessions.get(d.id);
  const r = await login(FIXED, d.email, freshIp(), business, business ? "setup: business sign-in" : "setup: driver sign-in");
  if (r.status !== 200) throw new Error("sign-in failed for " + d.email + ": " + r.text);
  const s = { token: r.json.session.access_token, refresh: r.json.session.refresh_token, ip: freshIp() };
  sessions.set(d.id, s);
  return s;
}
const owners = await pool(S.owners, 20, (o) => sessionFor(o, true));
const pins = await pool(S.shops, 20, async (s) => {
  const r = await call(FIXED, "POST", "/api/app/pin/session", { ip: freshIp(), body: { pin: s.pin }, name: "setup: PIN sign-in" });
  if (r.status !== 200) throw new Error("PIN failed: " + r.text);
  return r.json.pin_session;
});

// ---------- 2. Token refresh storm
if (want("refresh")) {
  const group = await pool(paidDrivers.slice(300, 450), 30, (d) => sessionFor(d));
  await resetLimits();
  const today = await Promise.all(group.slice(0, 75).map((s) => call(TODAY, "POST", "/api/app/auth/refresh", { ip: freshIp(), body: { refresh_token: s.refresh }, name: "refresh storm (today)" })));
  const fixed = await Promise.all(group.slice(75).map((s) => call(FIXED, "POST", "/api/app/auth/refresh", { ip: freshIp(), body: { refresh_token: s.refresh }, name: "refresh storm (fix)" })));
  group.slice(0, 75).forEach((s, i) => today[i].status === 200 && (s.refresh = today[i].json.session.refresh_token));
  group.slice(75).forEach((s, i) => fixed[i].status === 200 && (s.refresh = fixed[i].json.session.refresh_token));
  const a = today.filter((r) => r.status === 200).length, b = fixed.filter((r) => r.status === 200).length;
  // A 401 signs the person out of the app; busy must be a 503 (retry later).
  const signedOut = today.filter((r) => r.status === 401).length;
  record("75 drivers reopen the app at once, without the secret key: nobody signed out", signedOut === 0, `${a}/75 renewed now, ${75 - a - signedOut} asked to retry, ${signedOut} signed out`);
  record("75 drivers reopen the app at once, with IP forwarding", b === 75, `${b}/75 kept their session`);
  // A refresh token works once (Supabase rotates them).
  const s = group[80];
  const again = await call(FIXED, "POST", "/api/app/auth/refresh", { ip: freshIp(), body: { refresh_token: "reused-" + s.refresh.slice(0, 4) }, name: "refresh reused" });
  record("an old refresh token is refused", again.status === 401, "status " + again.status);
}

// ---------- 3. Peak: drivers use benefits while businesses confirm them
async function runBenefitUse(d, k) {
  const s = await sessionFor(d);
  const shopIndex = (k * 7 + d.id.charCodeAt(0)) % S.shops.length;
  const shop = S.shops[shopIndex];
  const benefit = shop.benefits[k % 4];
  await call(FIXED, "GET", "/api/app/driver/home", { token: s.token, ip: s.ip });
  await call(FIXED, "GET", "/api/app/driver/benefits", { token: s.token, ip: s.ip });
  await call(FIXED, "GET", "/api/app/driver/benefits/" + benefit.id, { token: s.token, ip: s.ip });
  const code = await call(FIXED, "POST", "/api/app/driver/codes", { token: s.token, ip: s.ip, body: { benefit_id: benefit.id } });
  if (code.status !== 200) return { ok: false, why: "code " + code.status + " " + code.text.slice(0, 100) };
  // Half the counters use the owner's account, half the business PIN.
  const byPin = k % 2 === 0;
  const redeem = byPin
    ? await call(FIXED, "POST", "/api/app/pin/redeem", { ip: freshIp(), headers: { "x-rp-pin": pins[shopIndex] }, body: { token: code.json.token } })
    : await call(FIXED, "POST", "/api/app/business/redeem", { token: owners[shopIndex].token, ip: owners[shopIndex].ip, body: { token: code.json.token } });
  if (redeem.status !== 200) return { ok: false, why: "redeem " + redeem.status + " " + redeem.text.slice(0, 100) };
  const status = await call(FIXED, "GET", "/api/app/driver/codes/" + code.json.token, { token: s.token, ip: s.ip });
  const use = status.json?.use;
  const rule = benefitRule(shopIndex);
  let cents = 0;
  if (benefit.kind === "percent") {
    const paid = Math.round((5 + ((k * 37) % 9000) / 100) * 100) / 100;
    const note = await call(FIXED, "POST", "/api/app/driver/paid", { token: s.token, ip: s.ip, body: { id: use?.id, amount: String(paid).replace(".", ",") } });
    if (note.status !== 200) return { ok: false, why: "paid " + note.status + " " + note.text.slice(0, 100) };
    cents = Math.round(percentSavings(paid, rule.percent.p, rule.percent.cap) * 100);
    if (Math.round(note.json.savings * 100) !== cents) return { ok: false, why: `percent saving ${note.json.savings} != ${cents / 100}` };
  } else {
    cents = Math.round(rule[benefit.kind] * 100);
    if (Math.round((use?.savings_amount ?? -1) * 100) !== cents) return { ok: false, why: `saving ${use?.savings_amount} != ${cents / 100} (${benefit.kind})` };
  }
  addSaving(d.id, cents);
  await call(FIXED, "GET", "/api/app/driver/history", { token: s.token, ip: s.ip });
  return { ok: true };
}
if (want("peak")) {
  const group = paidDrivers.slice(0, 100);
  await pool(group, 25, (d) => sessionFor(d));
  const t = Date.now();
  const out = await pool(group.flatMap((d) => [0, 1, 2, 3].map((k) => [d, k])), 100, ([d, k]) => runBenefitUse(d, k));
  const bad = out.filter((o) => !o.ok);
  record("100 drivers × 4 benefit uses (100 at the same time)", bad.length === 0, `${out.length - bad.length}/${out.length} used and confirmed in ${Math.round((Date.now() - t) / 1000)} s${bad.length ? "; first problems: " + JSON.stringify(bad.slice(0, 3)) : ""}`);
}

// ---------- 4. Races
if (want("races")) {
  const d = paidDrivers[5];
  const s = await sessionFor(d);
  const shop = 3;
  const code = await call(FIXED, "POST", "/api/app/driver/codes", { token: s.token, ip: s.ip, body: { benefit_id: S.shops[shop].benefits[0].id } });
  const tries = await Promise.all([
    ...Array.from({ length: 6 }, () => call(FIXED, "POST", "/api/app/business/redeem", { token: owners[shop].token, ip: owners[shop].ip, body: { token: code.json.token }, name: "race: same code" })),
    ...Array.from({ length: 6 }, () => call(FIXED, "POST", "/api/app/pin/redeem", { ip: freshIp(), headers: { "x-rp-pin": pins[shop] }, body: { token: code.json.token }, name: "race: same code" })),
  ]);
  const wins = tries.filter((r) => r.status === 200).length;
  record("one QR code confirmed by 12 counters at once", wins === 1, `${wins} succeeded (must be 1)`);
  if (wins === 1) addSaving(d.id, Math.round(benefitRule(shop).amount * 100));
  // Another business can't confirm it.
  const code2 = await call(FIXED, "POST", "/api/app/driver/codes", { token: s.token, ip: s.ip, body: { benefit_id: S.shops[shop].benefits[0].id } });
  const other = await call(FIXED, "POST", "/api/app/business/redeem", { token: owners[shop + 1].token, ip: owners[shop + 1].ip, body: { token: code2.json.token } });
  record("another business can't confirm a code", other.status >= 400, "status " + other.status);
  // A driver without membership can't get a code.
  const u = await sessionFor(unpaidDrivers[0]);
  const no = await call(FIXED, "POST", "/api/app/driver/codes", { token: u.token, ip: u.ip, body: { benefit_id: S.shops[0].benefits[0].id } });
  record("no membership, no code (and the app gets 402)", no.status === 402, "status " + no.status);
  // Writing the paid amount twice at once keeps one consistent saving.
  const c3 = await call(FIXED, "POST", "/api/app/driver/codes", { token: s.token, ip: s.ip, body: { benefit_id: S.shops[2].benefits[3].id } });
  await call(FIXED, "POST", "/api/app/business/redeem", { token: owners[2].token, ip: owners[2].ip, body: { token: c3.json.token } });
  const st = await call(FIXED, "GET", "/api/app/driver/codes/" + c3.json.token, { token: s.token, ip: s.ip });
  const both = await Promise.all([40, 60].map((a) => call(FIXED, "POST", "/api/app/driver/paid", { token: s.token, ip: s.ip, body: { id: st.json.use.id, amount: a }, name: "race: paid amount" })));
  const stored = Number(psql(`select savings_amount from rp_redemptions where id='${st.json.use.id}'`));
  const rule = benefitRule(2).percent;
  const allowed = [40, 60].map((a) => percentSavings(a, rule.p, rule.cap));
  record("two paid amounts sent at once keep one exact saving", allowed.includes(stored) && both.every((r) => r.status === 200), `stored ${stored}, allowed ${allowed.join(" or ")}`);
  const finalPaid = Number(psql(`select driver_paid from rp_redemptions where id='${st.json.use.id}'`));
  addSaving(d.id, Math.round(percentSavings(finalPaid, rule.p, rule.cap) * 100));
}

// ---------- 5. Payments: many drivers pay with Yappy at once
const ipnHash = (order, status) => createHmac("sha256", Buffer.from(S.yappySecret, "base64").toString().split(".")[0]).update(order + status + "https://rideperks.app").digest("hex");
const ipn = (order, status = "E", name = "Yappy notice (IPN)") =>
  call(FIXED, "GET", `/api/payments/yappy/ipn?orderId=${order}&status=${status}&domain=${encodeURIComponent("https://rideperks.app")}&hash=${ipnHash(order, status)}`, { name });
if (want("payments")) {
  const group = unpaidDrivers.slice(0, 100);
  await pool(group, 25, (d) => sessionFor(d));
  const started = await Promise.all(group.map(async (d, i) => {
    const s = await sessionFor(d);
    return call(FIXED, "POST", "/api/app/driver/membership/pay", { token: s.token, ip: s.ip, body: { plan: i % 4 ? "monthly" : "annual", accepted: true, phone: "6" + String(1000000 + i).slice(-7), platform: "ios" } });
  }));
  const orders = started.map((r) => r.json?.order_id).filter(Boolean);
  record("100 drivers start a Yappy payment at once", orders.length === 100, `${orders.length}/100 orders; ${JSON.stringify(meter("POST /api/app/driver/membership/pay").summary().errors)}`);
  // Yappy confirms all at once, and sends 30 of them twice (it retries).
  const notices = await Promise.all([...orders, ...orders.slice(0, 30)].map((o) => ipn(o)));
  record("130 payment notices at once (30 repeated)", notices.every((r) => r.status === 200), `${notices.filter((r) => r.status === 200).length}/130 accepted`);
  const ids = group.map((d) => `'${d.id}'`).join(",");
  const counts = psql(`select count(*) filter (where status='paid'), count(distinct driver_id) filter (where status='paid') from rp_payment_orders where driver_id in (${ids})`);
  const members = psql(`select count(*), min(valid_until - now())::text, max(valid_until - now())::text from rp_memberships where driver_id in (${ids})`);
  const [monthly, annual] = [psql(`select count(*) from rp_memberships m join rp_payment_orders o on o.driver_id=m.driver_id and o.status='paid' where m.driver_id in (${ids}) and o.plan='monthly' and m.valid_until between now()+interval '29 days' and now()+interval '32 days'`), psql(`select count(*) from rp_memberships m join rp_payment_orders o on o.driver_id=m.driver_id and o.status='paid' where m.driver_id in (${ids}) and o.plan='annual' and m.valid_until between now()+interval '360 days' and now()+interval '370 days'`)];
  record("every payment counted once, never twice", counts === "100|100" && Number(monthly) === 75 && Number(annual) === 25, `paid orders|drivers: ${counts}; monthly ok ${monthly}/75, annual ok ${annual}/25; memberships: ${members}`);
  const receipts = psql(`select count(*) from rp_notifications where user_id in (${ids}) and kind='payment'`);
  record("one payment notification per driver", Number(receipts) === 100, receipts + " notifications");
  // A forged notice is refused.
  const forged = await call(FIXED, "GET", `/api/payments/yappy/ipn?orderId=${orders[0]}&status=E&domain=${encodeURIComponent("https://rideperks.app")}&hash=${"0".repeat(64)}`, { name: "forged IPN" });
  record("a forged payment notice is refused", forged.status === 401, "status " + forged.status);
  // Those drivers can now get codes.
  const s = await sessionFor(group[0]);
  const code = await call(FIXED, "POST", "/api/app/driver/codes", { token: s.token, ip: s.ip, body: { benefit_id: S.shops[0].benefits[0].id } });
  record("after paying, the driver can use benefits", code.status === 200, "status " + code.status);
}

// ---------- 6. Sustained: a busy hour of 1,000 daily users, compressed
if (want("sustained")) {
  const group = paidDrivers.slice(100, 400);
  await pool(group, 25, (d) => sessionFor(d));
  const until = Date.now() + 90_000;
  let done = 0, bad = 0;
  const firsts = [];
  await Promise.all(group.map(async (d, i) => {
    let k = 10 + i;
    await new Promise((r) => setTimeout(r, Math.random() * 5000));
    while (Date.now() < until) {
      const roll = Math.random();
      const s = await sessionFor(d);
      if (roll < 0.35) {
        const o = await runBenefitUse(d, k++);
        done++;
        if (!o.ok) {
          bad++;
          if (firsts.length < 3) firsts.push(o.why);
        }
      } else if (roll < 0.7) await call(FIXED, "GET", "/api/app/driver/home", { token: s.token, ip: s.ip });
      else if (roll < 0.85) await call(FIXED, "GET", "/api/app/driver/benefits", { token: s.token, ip: s.ip });
      else await call(FIXED, "GET", "/api/app/driver/history", { token: s.token, ip: s.ip });
      await new Promise((r) => setTimeout(r, 1000 + Math.random() * 4000));
    }
  }));
  record("300 drivers active for 90 s (a peak hour of ~1,000 daily users)", bad === 0, `${done} benefit uses, ${bad} failed${firsts.length ? ": " + firsts.join(" | ") : ""}`);
}

// ---------- 7. Savings: Actividad's total equals our own arithmetic, to the cent
if (touched.size) {
  const drivers = [...touched];
  const wrong = [];
  await pool(drivers, 20, async (id) => {
    const d = S.drivers.find((x) => x.id === id);
    const s = await sessionFor(d);
    const h = await call(FIXED, "GET", "/api/app/driver/history", { token: s.token, ip: s.ip, name: "check: history total" });
    const got = Math.round(Number(h.json?.total?.total) * 100);
    if (got !== expected.get(id)) wrong.push(`${d.email}: app ${got / 100}, expected ${expected.get(id) / 100}`);
  });
  record(`Actividad's total is exact for ${drivers.length} drivers`, wrong.length === 0, wrong.length ? wrong.slice(0, 5).join("; ") : "every total matches to the cent");
}

// ---------- 8. Daily job with many memberships ending
if (want("cron")) {
  const soon = paidDrivers.slice(0, 250).map((d) => `'${d.id}'`).join(",");
  const gone = paidDrivers.slice(250, 400).map((d) => `'${d.id}'`).join(",");
  psql(`update rp_memberships set valid_until = now() + interval '2 days 12 hours' where driver_id in (${soon}); update rp_memberships set valid_until = now() - interval '12 hours' where driver_id in (${gone});`);
  const run = () => call(TODAY, "GET", "/api/cron/daily", { headers: { Authorization: "Bearer " + S.cronSecret }, name: "daily job" });
  const first = await run();
  const after1 = Number(psql(`select count(*) from rp_notifications where kind='payment' and title like '%membres%'`));
  const second = await run();
  const after2 = Number(psql(`select count(*) from rp_notifications where kind='payment' and title like '%membres%'`));
  record("daily job: 250 memberships ending + 150 ended", first.status === 200 && after1 >= 400, `status ${first.status} in ${Math.round(first.ms)} ms (Vercel's limit is 60 s); ${after1} notices; response ${first.text.slice(0, 200)}`);
  record("running the daily job twice sends nothing twice", second.status === 200 && after2 === after1, `${after1} → ${after2} notices`);
}

// ---------- report
const guard = await (await fetch("http://127.0.0.1:54321/__stats")).json();
const summary = Object.values(meters).map((m) => m.summary());
console.log("\nLatency by endpoint (ms):");
console.table(summary.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== "errors"))));
console.log("Calls blocked from leaving this computer:", guard.guard);
writeFileSync(join(DIR, "results.json"), JSON.stringify({ results, summary, gateway: guard }, null, 2));
console.log(`\n${results.filter((r) => r.verdict).length}/${results.length} checks passed`);
