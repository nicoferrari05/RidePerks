// The members' monthly recap: who gets it (202612220001_member_recap.sql) and
// how the daily job sends both monthly emails (lib/monthly.ts) without ever
// giving a driver two for the same month.
import { registerHooks } from "node:module";
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";

process.env.ADMIN_SESSION_SECRET = "x".repeat(40);
process.env.SITE_URL = "https://x.test";
delete process.env.MONTHLY_SUMMARY_DAILY_LIMIT;

// lib/monthly.ts with a database and a mailbox made here.
const js = (code) => ({ url: "data:text/javascript," + encodeURIComponent(code), shortCircuit: true });
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "server-only") return js("");
    if (spec === "@/lib/supabase-server") return js("export const getSupabaseAdmin = () => globalThis.recapTest.db;");
    if (spec === "@/lib/email") return js("export const sendEmailBatch = (mails) => globalThis.recapTest.send(mails);");
    if (spec.startsWith("@/")) return next(new URL("../" + spec.slice(2) + ".ts", import.meta.url).href, ctx);
    return next(spec, ctx);
  },
});
const { sendMonthlySummaries } = await import("../lib/monthly.ts");

let db;
const dir = new URL("../supabase/migrations/", import.meta.url);
before(async () => {
  db = new PGlite();
  await db.exec(
    "create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}'); create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);",
  );
  for (const name of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    try {
      await db.exec(readFileSync(new URL(name, dir), "utf8"));
    } catch (e) {
      throw new Error(name + ": " + e.message);
    }
  }
  await db.exec("update rp_settings set value='false' where key='free_access'");
  await db.exec("insert into rp_settings(key,value) values('catalog_live','true') on conflict(key) do update set value='true'");
});
after(async () => {
  await db.close();
});

const rows = async (sql, params = []) => (await db.query(sql, params)).rows;

async function user(name) {
  const id = randomUUID();
  await rows("insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)", [id, id + "@prueba.test", JSON.stringify({ full_name: name })]);
  return id;
}
async function driver({ member = true, name = "Ana Pérez" } = {}) {
  const id = await user(name);
  await rows("update rp_profiles set status='verified' where id=$1", [id]);
  if (member) await rows("insert into rp_memberships(driver_id,valid_until) values($1,now()+interval '10 days')", [id]);
  return id;
}
async function shop(name) {
  const owner = await user("Comercio");
  await rows("update rp_profiles set role='business' where id=$1", [owner]);
  const [{ id }] = await rows("select rp_save_business(null,$1) as id", [
    JSON.stringify({ name, description: "Pruebas", address: "Panamá", category: "comida", owner_user_id: owner }),
  ]);
  const [benefit] = await rows(
    "insert into rp_benefits(business_id,title,description,discount_label,terms) values($1,'Beneficio','Pruebas','10%','Condiciones') returning id",
    [id],
  );
  return { id, name, benefit: benefit.id };
}
/** A use at a given moment, as the counter leaves it. */
async function redeem(who, where, saved, at) {
  const [token] = await rows("insert into rp_qr_tokens(driver_id,benefit_id,status,used_at) values($1,$2,'used',$3) returning id", [who, where.benefit, at]);
  await rows(
    "insert into rp_redemptions(driver_id,benefit_id,business_id,qr_token_id,benefit_title,business_name,savings_amount,redeemed_at) values($1,$2,$3,$4,'Beneficio',$5,$6,$7)",
    [who, where.benefit, where.id, token.id, where.name, saved, at],
  );
}
const recaps = (month) => rows("select * from rp_recap_recipients($1,500)", [month]);
const summaries = (month) => rows("select * from rp_summary_recipients($1,500)", [month]);
const has = (list, id) => list.some((r) => r.driver_id === id);

test("a member's recap adds up their own month, in Panama time", async () => {
  const month = "2020-01-01";
  const ana = await driver(), other = await driver();
  const oil = await shop("Taller Uno"), food = await shop("Fonda Dos");
  // 31 Dec 23:30 and 1 Feb 00:30 in Panama are other months.
  await redeem(ana, oil, 100, "2020-01-01T04:30:00Z");
  await redeem(ana, oil, 100, "2020-02-01T05:30:00Z");
  await redeem(ana, food, 4.25, "2020-01-01T05:30:00Z");
  await redeem(ana, food, null, "2020-01-15T15:00:00Z");
  await redeem(ana, oil, 50.5, "2020-02-01T04:30:00Z");
  await redeem(other, oil, 7, "2020-01-10T15:00:00Z");
  const list = await recaps(month);
  const mine = list.find((r) => r.driver_id === ana);
  assert.deepEqual(
    { ...mine, saved: Number(mine.saved) },
    { driver_id: ana, full_name: "Ana Pérez", email: ana + "@prueba.test", uses: 3, saved: 54.75, favorite: "Fonda Dos" },
  );
  assert.equal(Number(list.find((r) => r.driver_id === other).saved), 7);
  assert.equal((await rows("select * from rp_recap_recipients($1,1)", [month])).length, 1);
  assert.equal((await rows("select * from rp_recap_recipients($1,null)", [month])).length, 0);
});

test("the favourite is the most used; a tie goes to the bigger saving", async () => {
  const month = "2020-03-01";
  const ana = await driver();
  const a = await shop("Uno"), b = await shop("Dos");
  await redeem(ana, a, 9, "2020-03-02T15:00:00Z");
  await redeem(ana, b, 2, "2020-03-20T15:00:00Z");
  assert.equal((await recaps(month))[0].favorite, "Uno");
  await redeem(ana, b, 2, "2020-03-21T15:00:00Z");
  assert.equal((await recaps(month))[0].favorite, "Dos");
});

test("only open, real accounts with access, uses and the summary on get a recap", async () => {
  const month = "2020-04-01";
  const place = await shop("Taller"), hidden = await shop("[PRUEBA] Taller");
  await rows("update rp_businesses set is_test=true where id=$1", [hidden.id]);
  const used = async (id, where = place) => (await redeem(id, where, 5, "2020-04-10T15:00:00Z"), id);
  const ok = await used(await driver());
  const out = {
    "no uses": await driver(),
    "only a test business": await used(await driver(), hidden),
    "no membership": await used(await driver({ member: false })),
    tester: await used(await driver()),
    "opted out": await used(await driver()),
    closed: await used(await driver()),
    suspended: await used(await driver()),
    "already emailed": await used(await driver()),
  };
  await rows("update rp_profiles set is_tester=true where id=$1", [out.tester]);
  await rows("update rp_profiles set summary_email=false where id=$1", [out["opted out"]]);
  await rows("select rp_close_profile($1,'Cierre de prueba.')", [out.closed]);
  await rows("update rp_profiles set status='suspended' where id=$1", [out.suspended]);
  await rows("insert into rp_summary_emails(driver_id,month) values($1,$2)", [out["already emailed"], month]);
  const list = await recaps(month);
  assert.ok(has(list, ok));
  for (const [why, id] of Object.entries(out)) assert.ok(!has(list, id), why);
  // Nobody is in both lists, and the general summary covers who has no access.
  const general = await summaries(month);
  assert.ok(has(general, out["no membership"]));
  assert.ok(!general.some((r) => has(list, r.driver_id)));
  // A membership that ends after the recap doesn't bring the other email.
  await rows("insert into rp_summary_emails(driver_id,month) values($1,$2)", [ok, month]);
  await rows("update rp_memberships set valid_until=now()-interval '1 minute' where driver_id=$1", [ok]);
  assert.ok(!has(await summaries(month), ok));
});

test("the recap function is closed to browser roles", async () => {
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    try {
      await assert.rejects(rows("select * from rp_recap_recipients('2020-01-01',1)"), /permission denied/);
    } finally {
      await db.exec("reset role");
    }
  }
});

// The sender, over a small stand-in for supabase-js.
const january = new Date("2027-01-02T12:00:00Z");
let state;
beforeEach(() => {
  state = { members: [], others: [], marked: [], sent: [], sendWorks: true, recapError: null, markError: null, limits: {} };
  const pending = (list, limit) => list.filter((p) => !state.marked.includes(p.driver_id)).slice(0, limit);
  globalThis.recapTest = {
    send: async (mails) => {
      if (state.sendWorks) state.sent.push(...mails);
      return state.sendWorks;
    },
    db: {
      rpc: async (name, args) => {
        if (name === "rp_monthly_stats")
          return { data: { uses: 9, drivers: 3, saved: "60.00", benefits: 5, businesses: 2, top: [] }, error: null };
        state.limits[name] = args.p_limit;
        if (name === "rp_recap_recipients")
          return state.recapError ? { data: null, error: state.recapError } : { data: pending(state.members, args.p_limit), error: null };
        return { data: pending(state.others, args.p_limit), error: null };
      },
      from: (table) => ({
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { value: true } }) }) }),
        insert: async (list) => {
          assert.equal(table, "rp_summary_emails");
          if (state.markError) return { error: state.markError };
          assert.ok(list.every((r) => r.month === "2026-12-01"));
          state.marked.push(...list.map((r) => r.driver_id));
          return { error: null };
        },
        delete: () => ({
          eq: () => ({
            in: async (_column, ids) => {
              state.marked = state.marked.filter((id) => !ids.includes(id));
              return { error: null };
            },
          }),
        }),
      }),
    },
  };
});
const person = (n, extra) => ({ driver_id: "00000000-0000-4000-8000-" + String(n).padStart(12, "0"), full_name: "Ana Pérez", email: n + "@prueba.test", ...extra });
const member = (n) => person(n, { uses: 2, saved: "31.00", favorite: "Taller" });

test("members get their recap, the others the summary, each once and with a way out", async () => {
  state.members = [member(1)];
  state.others = [person(2)];
  assert.equal(await sendMonthlySummaries(january), 2);
  assert.deepEqual(state.sent.map((m) => [m.to, m.subject]), [
    ["1@prueba.test", "Tu diciembre: ahorraste $31.00"],
    ["2@prueba.test", "$20.00 de ahorro promedio en diciembre"],
  ]);
  for (const m of state.sent) {
    assert.match(m.headers["List-Unsubscribe"], /^<https:\/\/x\.test\/api\/email\/unsubscribe\?u=/);
    assert.equal(m.headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  }
  assert.equal(state.limits.rp_summary_recipients, 79);
  assert.equal(await sendMonthlySummaries(january), 0);
  assert.equal(state.sent.length, 2);
  assert.equal(await sendMonthlySummaries(new Date("2027-01-08T12:00:00Z")), 0);
});

test("both emails share one daily limit", async () => {
  state.members = Array.from({ length: 90 }, (_, i) => member(i + 1));
  state.others = [person(500)];
  assert.equal(await sendMonthlySummaries(january), 80);
  assert.equal(await sendMonthlySummaries(january), 11);
  assert.equal(new Set(state.sent.map((m) => m.to)).size, 91);
});

test("without the migration, or if the recap can't be read, the summary still goes out", async (t) => {
  const info = t.mock.method(console, "info", () => {}), error = t.mock.method(console, "error", () => {});
  state.others = [person(2), person(3)];
  state.recapError = { code: "PGRST202", message: "Could not find the function" };
  assert.equal(await sendMonthlySummaries(january), 2);
  assert.deepEqual([info.mock.callCount(), error.mock.callCount()], [1, 0]);
  state.marked = [];
  state.recapError = { code: "57014", message: "timeout" };
  assert.equal(await sendMonthlySummaries(january), 2);
  assert.equal(error.mock.callCount(), 1);
});

test("nobody is emailed unless they're marked first, and a failed send can be tried again", async () => {
  state.members = [member(1)];
  state.markError = { message: "duplicate key" };
  await assert.rejects(sendMonthlySummaries(january), /duplicate key/);
  assert.equal(state.sent.length, 0);
  state.markError = null;
  state.sendWorks = false;
  assert.equal(await sendMonthlySummaries(january), 0);
  assert.deepEqual(state.marked, []);
  state.sendWorks = true;
  assert.equal(await sendMonthlySummaries(january), 1);
});
