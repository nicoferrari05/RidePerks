// Load test stack (December 18, 2026): the real Next production build and
// the real migrations, on this computer only. Nothing reaches production.
//
//   Postgres 17 (:54329)  <- every migration in supabase/migrations
//   PostgREST (:54330)     <- the same REST API Supabase runs
//   gateway (:54321)       <- Supabase's URL: /rest/v1 -> PostgREST, a fake
//                             Auth (bcrypt, rotating refresh tokens, Supabase's
//                             per-IP limit on the token endpoint), Storage in
//                             memory, a fake Yappy
//   Next (:3600)           <- as production today (anon key for sign-in)
//   Next (:3601)           <- with SUPABASE_SECRET_KEY: the IP-forwarding fix
//
//   LOADTEST_DIR=<folder with pg/pgsql/bin and postgrest/postgrest.exe>
//   node scripts/loadtest/stack.mjs [--build] [--drivers=600]
// Then: node scripts/loadtest/run.mjs
import { createServer, request as httpRequest } from "node:http";
import { readFileSync, writeFileSync, existsSync, readdirSync, rmSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { generateKeyPairSync, sign, randomUUID, randomBytes } from "node:crypto";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const DIR = process.env.LOADTEST_DIR;
if (!DIR || !existsSync(join(DIR, "pg", "pgsql", "bin", "psql.exe"))) {
  console.error("Set LOADTEST_DIR to the folder with pg/pgsql/bin and postgrest/.");
  process.exit(1);
}
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")).map(([k, v]) => [k, v ?? true]));
const DRIVERS = Number(args.drivers || 600);
const BUSINESSES = Number(args.businesses || 20);
const PG = { host: "127.0.0.1", port: 54329, db: "rp_load" };
const GATEWAY = "http://127.0.0.1:54321";
const REST = "http://127.0.0.1:54330";
const PASSWORD = "LoadTest-Pass-1";
const ADMIN_SESSION_SECRET = "loadtest-".repeat(5);
const YAPPY_SECRET = Buffer.from("loadtestkey.loadtest").toString("base64");
const CRON_SECRET = "loadtest-cron";
const SECRET_KEY = "sb_secret_loadtest";

// --- keys: one ES256 pair signs every token, like Supabase's signing keys.
const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "lt1", alg: "ES256", use: "sig", key_ops: ["verify"] };
writeFileSync(join(DIR, "jwks.json"), JSON.stringify({ keys: [jwk] }));
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
function jwt(claims, seconds = 3600) {
  const now = Math.floor(Date.now() / 1000);
  const body = b64({ alg: "ES256", kid: "lt1", typ: "JWT" }) + "." + b64({ iss: GATEWAY + "/auth/v1", iat: now, exp: now + seconds, ...claims });
  return body + "." + sign("sha256", Buffer.from(body), { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url");
}
const ANON = jwt({ role: "anon" }, 10 * 365 * 86400);
const SERVICE = jwt({ role: "service_role" }, 10 * 365 * 86400);

// --- database
const bin = (name) => join(DIR, "pg", "pgsql", "bin", name + ".exe");
function psql(sqlOrFile, db = PG.db) {
  const isFile = !sqlOrFile.includes("\n") && sqlOrFile.endsWith(".sql");
  const r = spawnSync(bin("psql"), ["-h", PG.host, "-p", String(PG.port), "-U", "postgres", "-d", db, "-q", "-v", "ON_ERROR_STOP=1", ...(isFile ? ["-f", sqlOrFile] : ["-c", sqlOrFile])], { encoding: "utf8", env: { ...process.env, PGCLIENTENCODING: "UTF8" }, maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error((isFile ? sqlOrFile : sqlOrFile.slice(0, 200)) + "\n" + r.stderr);
  return r.stdout;
}
function resetDatabase() {
  psql("drop database if exists rp_load with (force)", "postgres");
  psql("create database rp_load", "postgres");
  psql(resolve("scripts/loadtest/prelude.sql"));
  for (const f of readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql")).sort())
    psql(resolve("supabase/migrations", f));
  psql(resolve("scripts/loadtest/fake-auth.sql"));
}

// --- seed: drivers (most with an active membership), businesses with an
// owner, a PIN and one benefit of each savings kind.
async function seed() {
  process.env.ADMIN_SESSION_SECRET = ADMIN_SESSION_SECRET; // the PIN hash key, as in Next
  const { hashPin } = await import(pathToFileURL(resolve("lib/pinAuth.ts")).href);
  const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
  const lines = [
    "begin;",
    "update rp_settings set value='false' where key='free_access';",
    "insert into rp_settings values('catalog_live','true') on conflict (key) do update set value='true';",
    `create temp table pw as select extensions.crypt(${q(PASSWORD)}, extensions.gen_salt('bf',10)) h;`,
  ];
  const drivers = [], owners = [], shops = [];
  for (let i = 0; i < DRIVERS; i++) {
    const id = randomUUID();
    drivers.push({ id, email: `conductor${i}@carga.test`, paid: i < DRIVERS * 0.8 });
    lines.push(`insert into auth.users(id,email,encrypted_password,raw_user_meta_data) select ${q(id)},${q(drivers[i].email)},h,${q(JSON.stringify({ full_name: "Conductor " + i, phone: "+507 6" + String(1000000 + i).slice(-7), platform: "uber" }))} from pw;`);
  }
  lines.push(`update rp_profiles set status='verified' where id in (select id from auth.users where email like 'conductor%');`);
  // Membership: 80% active (various end dates), 20% never paid.
  drivers.forEach((d, i) => {
    if (d.paid) lines.push(`insert into rp_memberships(driver_id,valid_until) values(${q(d.id)}, now() + interval '${5 + (i % 25)} days');`);
  });
  for (let i = 0; i < BUSINESSES; i++) {
    const owner = randomUUID();
    const pin = "LTRP" + String(i).padStart(2, "0") + "K7Q" + "ABCDEFGHJKMNPQRSTUVWXYZ"[i % 23];
    owners.push({ id: owner, email: `comercio${i}@carga.test` });
    shops.push({ id: null, owner, pin, benefits: [] });
    lines.push(`insert into auth.users(id,email,encrypted_password,raw_user_meta_data) select ${q(owner)},${q(owners[i].email)},h,${q(JSON.stringify({ full_name: "Comercio " + i, phone: "+507 6900" + String(1000 + i) }))} from pw;`);
    lines.push(`update rp_profiles set role='business' where id=${q(owner)};`);
    lines.push(`select rp_set_business_pin(rp_save_business(null, ${q(JSON.stringify({ name: "Comercio de carga " + i, description: "Prueba de carga", address: "Vía España " + i, category: ["mantenimiento", "comida", "combustible", "salud"][i % 4], owner_user_id: owner }))}::jsonb), ${q(hashPin(pin))});`);
    const shop = `(select id from rp_businesses where owner_user_id=${q(owner)})`;
    const kinds = [
      { savings_kind: "amount", savings_amount: 3 + (i % 5), regular_price: null, special_price: null, savings_percent: null, savings_cap: null, title: "Descuento fijo" },
      { savings_kind: "free", savings_amount: null, regular_price: 8 + (i % 7), special_price: null, savings_percent: null, savings_cap: null, title: "Revisado de llantas gratis" },
      { savings_kind: "price", savings_amount: null, regular_price: 35, special_price: 25.5, savings_percent: null, savings_cap: null, title: "Cambio de aceite a precio especial" },
      { savings_kind: "percent", savings_amount: null, regular_price: 30 + (i % 4) * 10, special_price: null, savings_percent: 10 + (i % 3) * 5, savings_cap: i % 2 ? 6 : null, title: "Descuento en tu compra" },
    ];
    for (const k of kinds) {
      const id = randomUUID();
      shops[i].benefits.push({ id, kind: k.savings_kind });
      lines.push(`insert into rp_benefits(id,business_id,title,description,discount_label,terms,savings_kind,savings_amount,regular_price,special_price,savings_percent,savings_cap,monthly_limit) values(${q(id)},${shop},${q(k.title)},'Beneficio de la prueba de carga','Ahorra','Uno por visita',${q(k.savings_kind)},${k.savings_amount ?? "null"},${k.regular_price ?? "null"},${k.special_price ?? "null"},${k.savings_percent ?? "null"},${k.savings_cap ?? "null"},null);`);
    }
  }
  lines.push("commit;", "analyze;");
  const file = join(DIR, "seed.sql");
  writeFileSync(file, lines.join("\n"));
  psql(file);
  const ids = Object.fromEntries(
    psql("copy (select owner_user_id, id from rp_businesses) to stdout").trim().split(/\r?\n/).map((l) => l.split("\t")),
  );
  shops.forEach((s) => (s.id = ids[s.owner]));
  return { drivers, owners, shops };
}

// --- PostgREST
function startPostgrest() {
  const conf = join(DIR, "postgrest.conf");
  writeFileSync(conf, [
    `db-uri = "postgres://authenticator@${PG.host}:${PG.port}/${PG.db}"`,
    `db-schemas = "public,lt_auth"`,
    `db-anon-role = "anon"`,
    // Supabase's smallest computes give PostgREST a pool of about 10-15.
    `db-pool = ${Number(args.pool || 15)}`,
    `server-host = "127.0.0.1"`,
    `server-port = 54330`,
    `jwt-secret = "@${join(DIR, "jwks.json").replace(/\\/g, "/")}"`,
    `log-level = "error"`,
  ].join("\n"));
  // postgrest.exe needs libpq.dll, which ships with Postgres's binaries.
  const env = { ...process.env, PATH: join(DIR, "pg", "pgsql", "bin") + ";" + process.env.PATH };
  const p = spawn(join(DIR, "postgrest", "postgrest.exe"), [conf], { stdio: ["ignore", "inherit", "inherit"], env });
  p.on("exit", (c) => console.error("postgrest exited", c));
  return p;
}

// --- gateway: Supabase's URL
const stats = { requests: 0, tokenLimited: 0, byPath: {}, guard: {}, yappy: [], storageBytes: 0 };
const storage = new Map();
const buckets = new Map(); // Supabase's token-endpoint limit, per IP key
const LIMIT = { burst: 30, perSecond: 150 / 300 };
function allow(key) {
  if (args["no-auth-limit"]) return true;
  const now = Date.now() / 1000;
  const b = buckets.get(key) || { tokens: LIMIT.burst, at: now };
  b.tokens = Math.min(LIMIT.burst, b.tokens + (now - b.at) * LIMIT.perSecond);
  b.at = now;
  buckets.set(key, b);
  if (b.tokens < 1) return false;
  b.tokens -= 1;
  return true;
}
async function lt(fn, body) {
  const r = await fetch(REST + "/rpc/" + fn, {
    method: "POST",
    headers: { Authorization: "Bearer " + SERVICE, "Content-Type": "application/json", "Content-Profile": "lt_auth", "Accept-Profile": "lt_auth" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(fn + " " + r.status + " " + (await r.text()));
  return r.json();
}
function session(user, refresh) {
  const exp = 3600;
  return {
    access_token: jwt({ sub: user.id, aud: "authenticated", role: "authenticated", email: user.email, session_id: randomUUID(), aal: "aal1", amr: [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }] }, exp),
    token_type: "bearer", expires_in: exp, expires_at: Math.floor(Date.now() / 1000) + exp, refresh_token: refresh, user,
  };
}
const claims = (req) => {
  try {
    return JSON.parse(Buffer.from((req.headers.authorization || "").split(".")[1], "base64url"));
  } catch {
    return {};
  }
};

function proxy(req, res, raw) {
  const target = new URL(req.url.replace(/^\/rest\/v1/, ""), REST);
  const headers = { ...req.headers };
  delete headers.host;
  delete headers["content-length"];
  if (raw.length) headers["content-length"] = String(raw.length);
  const up = httpRequest(target, { method: req.method, headers, agent: restAgent }, (r) => {
    if (r.statusCode >= 500) {
      stats.rest5xx = (stats.rest5xx || 0) + 1;
      const chunks = [];
      r.on("data", (c) => chunks.push(c)).on("end", () => {
        console.error("[postgrest " + r.statusCode + "]", target.pathname, Buffer.concat(chunks).toString().slice(0, 300));
        res.writeHead(r.statusCode, r.headers);
        res.end(Buffer.concat(chunks));
      });
      return;
    }
    res.writeHead(r.statusCode, r.headers);
    r.pipe(res);
  });
  up.on("error", (e) => (console.error("[proxy]", target.pathname, e.message), res.writeHead(502), res.end(String(e))));
  up.end(raw);
}
import { Agent } from "node:http";
const restAgent = new Agent({ keepAlive: true, maxSockets: 256 });

async function auth(req, res, url, body) {
  const send = (status, data) => (res.writeHead(status, { "Content-Type": "application/json" }), res.end(data === undefined ? "" : JSON.stringify(data)));
  const path = url.pathname.replace(/^\/auth\/v1/, "");
  if (path === "/.well-known/jwks.json") return send(200, { keys: [jwk] });
  if (path === "/token") {
    const forwarded = String(req.headers.apikey || "").startsWith("sb_secret_") && req.headers["sb-forwarded-for"];
    const key = forwarded ? "fwd:" + req.headers["sb-forwarded-for"] : "ip:" + req.socket.remoteAddress;
    if (!allow(key)) {
      stats.tokenLimited++;
      return send(429, { code: "over_request_rate_limit", error_code: "over_request_rate_limit", msg: "Request rate limit reached", message: "Request rate limit reached" });
    }
    const grant = url.searchParams.get("grant_type");
    const out = grant === "password" ? await lt("sign_in", { p_email: body.email, p_password: body.password }) : await lt("refresh", { p_token: body.refresh_token });
    if (!out) return send(400, grant === "password" ? { code: "invalid_credentials", error_code: "invalid_credentials", msg: "Invalid login credentials", message: "Invalid login credentials" } : { code: "refresh_token_not_found", error_code: "refresh_token_not_found", msg: "Invalid Refresh Token: Refresh Token Not Found" });
    if (out.banned) return send(400, { code: "user_banned", error_code: "user_banned", msg: "User is banned" });
    return send(200, session(out.user, out.refresh_token));
  }
  if (path === "/user") {
    const id = claims(req).sub;
    if (req.method === "PUT") return send(200, await lt("update_user", { p_id: id, p_body: { ...(body.password ? { password: body.password } : {}), ...(body.data ? { user_metadata: body.data } : {}) } }));
    const u = id && (await lt("get_user", { p_id: id }));
    return u ? send(200, u) : send(401, { code: "bad_jwt", msg: "invalid JWT" });
  }
  if (path === "/logout") {
    const id = claims(req).sub;
    if (id) await lt("sign_out", { p_user: id });
    return send(204);
  }
  if (path === "/recover") return send(200, {});
  const admin = path.match(/^\/admin\/users\/?([^/?]*)$/);
  if (admin) {
    if (claims(req).role !== "service_role") return send(403, { msg: "not admin" });
    const id = admin[1];
    if (!id && req.method === "POST") {
      const u = await lt("create_user", { p_email: body.email, p_password: body.password, p_meta: body.user_metadata || {} });
      return u.exists ? send(422, { code: "email_exists", error_code: "email_exists", msg: "A user with this email address has already been registered" }) : send(200, u);
    }
    if (!id) return send(200, { users: await lt("list_users", { p_page: Number(url.searchParams.get("page") || 1), p_per: Number(url.searchParams.get("per_page") || 50) }), aud: "authenticated" });
    if (req.method === "DELETE") return (await lt("delete_user", { p_id: id })) ? send(200, {}) : send(404, { code: "user_not_found" });
    const u = req.method === "PUT" ? await lt("update_user", { p_id: id, p_body: body }) : await lt("get_user", { p_id: id });
    return u ? send(200, u) : send(404, { code: "user_not_found", error_code: "user_not_found", msg: "User not found" });
  }
  return send(404, { msg: "not in the fake auth: " + path });
}

function storageApi(req, res, url, raw) {
  const send = (status, data) => (res.writeHead(status, { "Content-Type": "application/json" }), res.end(JSON.stringify(data)));
  const path = decodeURIComponent(url.pathname.replace(/^\/storage\/v1/, ""));
  let m;
  if ((m = path.match(/^\/object\/sign\/([^/]+)$/)) && req.method === "POST") {
    const body = JSON.parse(raw.toString() || "{}");
    return send(200, (body.paths || []).map((p) => ({ path: p, signedURL: `/object/sign/${m[1]}/${p}?token=lt`, error: null })));
  }
  if ((m = path.match(/^\/object\/sign\/([^/]+)\/(.+)$/)) && req.method === "POST") return send(200, { signedURL: `/object/sign/${m[1]}/${m[2]}?token=lt` });
  if ((m = path.match(/^\/object\/(?:public\/|sign\/|authenticated\/)?([^/]+)\/(.+)$/))) {
    const key = m[1] + "/" + m[2];
    if (req.method === "POST" || req.method === "PUT") {
      storage.set(key, raw);
      stats.storageBytes += raw.length;
      return send(200, { Key: key, Id: randomUUID() });
    }
    if (req.method === "GET") return storage.has(key) ? (res.writeHead(200), res.end(storage.get(key))) : send(404, { error: "not_found" });
  }
  if ((m = path.match(/^\/object\/([^/]+)$/)) && req.method === "DELETE") {
    const body = JSON.parse(raw.toString() || "{}");
    const gone = (body.prefixes || []).filter((p) => storage.delete(m[1] + "/" + p));
    return send(200, gone.map((name) => ({ name })));
  }
  if (path.startsWith("/bucket")) return send(200, []);
  return send(404, { error: "not in the fake storage: " + path });
}

function yappy(req, res, url, body) {
  const send = (data) => setTimeout(() => (res.writeHead(200, { "Content-Type": "application/json" }), res.end(JSON.stringify(data))), 250);
  if (url.pathname.endsWith("/payments/validate/merchant")) return send({ status: { code: "0000" }, body: { token: "lt-" + randomBytes(6).toString("hex"), epochTime: Date.now() } });
  if (url.pathname.endsWith("/payments/payment-wc")) {
    stats.yappy.push({ orderId: body.orderId, total: body.total, alias: body.aliasYappy });
    return send({ status: { code: "0000" }, body: { token: "t-" + body.orderId, documentName: "doc-" + body.orderId, transactionId: "tx-" + body.orderId } });
  }
  return send({ status: { code: "9999" } });
}

function startGateway() {
  return new Promise((ok) =>
    createServer(async (req, res) => {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks);
      const url = new URL(req.url, GATEWAY);
      stats.requests++;
      const area = url.pathname.split("/").slice(0, 3).join("/");
      stats.byPath[area] = (stats.byPath[area] || 0) + 1;
      try {
        if (url.pathname.startsWith("/rest/v1")) return proxy(req, res, raw);
        let body = {};
        try {
          body = raw.length ? JSON.parse(raw.toString()) : {};
        } catch {}
        if (url.pathname.startsWith("/auth/v1")) return await auth(req, res, url, body);
        if (url.pathname.startsWith("/storage/v1")) return storageApi(req, res, url, raw);
        if (url.pathname.startsWith("/__yappy")) return yappy(req, res, url, body);
        if (url.pathname === "/__guard") return (stats.guard[raw.toString()] = (stats.guard[raw.toString()] || 0) + 1), res.end();
        if (url.pathname === "/__stats") return res.end(JSON.stringify({ ...stats, yappy: stats.yappy.length }));
        if (url.pathname === "/__reset-limits") return buckets.clear(), res.end("ok");
        res.writeHead(404);
        res.end();
      } catch (e) {
        console.error("gateway", url.pathname, e.message);
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ message: e.message }));
      }
    }).listen(54321, "127.0.0.1", ok),
  );
}

// --- Next
function nextEnv(extra = {}) {
  const blank = Object.fromEntries(
    readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_0-9]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), ""]),
  );
  return {
    ...process.env, ...blank,
    NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1",
    SUPABASE_URL: GATEWAY, NEXT_PUBLIC_SUPABASE_URL: GATEWAY, SUPABASE_ANON_KEY: ANON, NEXT_PUBLIC_SUPABASE_ANON_KEY: ANON, SUPABASE_SERVICE_ROLE_KEY: SERVICE,
    SITE_URL: "http://127.0.0.1:3600", ADMIN_PASSWORD: "loadtest-admin", ADMIN_SESSION_SECRET,
    YAPPY_MERCHANT_ID: "LOADTEST", YAPPY_SECRET_KEY: YAPPY_SECRET, YAPPY_DOMAIN: "https://rideperks.app", YAPPY_ENABLED: "true",
    CRON_SECRET, RESEND_API_KEY: "", SENTRY_DSN: "", NEXT_PUBLIC_SENTRY_DSN: "", POSTHOG_KEY: "", NEXT_PUBLIC_POSTHOG_KEY: "",
    LOADTEST_GATEWAY: GATEWAY,
    NODE_OPTIONS: "--import=" + pathToFileURL(resolve("scripts/loadtest/net-guard.mjs")).href +
      " --report-on-fatalerror --report-uncaught-exception --report-directory=" + DIR.replace(/\\/g, "/"),
    ...extra,
  };
}
function startNext(port, extra) {
  const p = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port), "-H", "127.0.0.1"], { env: nextEnv(extra), stdio: ["ignore", "pipe", "inherit"] });
  p.stdout.on("data", (d) => process.stdout.write("[next " + port + "] " + d));
  p.on("exit", (code, signal) => console.error(`[next ${port}] EXITED code=${code} signal=${signal}`));
  return p;
}
async function waitFor(url, tries = 120) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url);
      if (r.status < 500) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("not up: " + url);
}

// --- go
console.log("resetting rp_load and applying every migration…");
resetDatabase();
const people = await seed();
console.log(`seeded ${people.drivers.length} drivers, ${people.shops.length} businesses`);
startPostgrest();
await waitFor(REST + "/");
await startGateway();
console.log("gateway on " + GATEWAY);
if (args.build) {
  console.log("next build (against the local gateway)…");
  // Async: the gateway lives in this process and must keep answering the
  // build's static pages.
  const code = await new Promise((done) =>
    spawn(process.execPath, ["node_modules/next/dist/bin/next", "build"], { env: nextEnv(), stdio: "inherit" }).on("exit", done),
  );
  if (code !== 0) process.exit(1);
}
// The catalog lives in Next's data cache on disk (unstable_cache); the
// database was just rebuilt with new ids, so start it empty.
rmSync(".next/cache/fetch-cache", { recursive: true, force: true });
startNext(3600, {});
startNext(3601, { SUPABASE_SECRET_KEY: SECRET_KEY, SITE_URL: "http://127.0.0.1:3601" });
await waitFor("http://127.0.0.1:3600/api/app/me");
await waitFor("http://127.0.0.1:3601/api/app/me");
writeFileSync(join(DIR, "stack.json"), JSON.stringify({ password: PASSWORD, yappySecret: YAPPY_SECRET, cronSecret: CRON_SECRET, ...people }));
console.log("READY: next :3600 (as today) and :3601 (IP forwarding)");
