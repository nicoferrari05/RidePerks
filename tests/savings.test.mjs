// Exact savings (December 18, 2026): every kind of benefit gives the driver
// the exact saving, in the database (supabase/migrations/202612180001) and in
// both copies of the rules (lib/platform/savings.ts, mobile/src/lib/savings.ts),
// and Inicio's month/total and Actividad add up to the cent.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import * as web from "../lib/platform/savings.ts";
import * as app from "../mobile/src/lib/savings.ts";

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
});
after(async () => {
  await db.close();
});

const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];

async function user(meta = {}) {
  const id = randomUUID();
  await db.query("insert into auth.users(id,email,raw_user_meta_data) values($1,$3,$2)", [
    id,
    JSON.stringify(meta),
    id + "@prueba.test",
  ]);
  return id;
}

async function shopWithOwner() {
  const owner = await user({ full_name: "Comercio" });
  await db.query("update rp_profiles set role='business' where id=$1", [owner]);
  const shop = (
    await one("select rp_save_business(null,$1) as id", [
      JSON.stringify({ name: "Aliado", description: "Pruebas", address: "Panamá", category: "combustible", owner_user_id: owner }),
    ])
  ).id;
  return { owner, shop };
}

async function driver() {
  const id = await user({ full_name: "Conductor" });
  await db.query("update rp_profiles set status='verified' where id=$1", [id]);
  return id;
}

/** A benefit of this kind, through the same columns the app writes. */
async function benefit(shop, cols) {
  const c = web.savingsColumns(cols);
  return (
    await one(
      "insert into rp_benefits(business_id,title,description,discount_label,terms,savings_kind,savings_amount,regular_price,special_price,savings_percent,savings_cap) values($1,'Beneficio','Descripción','10%','Condiciones',$2,$3,$4,$5,$6,$7) returning id,savings_amount",
      [shop, c.savings_kind, c.savings_amount, c.regular_price, c.special_price, c.savings_percent, c.savings_cap],
    )
  );
}

async function use(owner, driverId, benefitId) {
  const t = (await one("select rp_issue_token($1,$2) as v", [driverId, benefitId])).v;
  await one("select rp_redeem_token($1,$2) as v", [owner, t.token]);
  return { token: t.token, row: await one("select * from rp_redemptions where qr_token_id=(select id from rp_qr_tokens where token=$1)", [t.token]) };
}

test("both copies of the rules are the same code", () => {
  for (const k of web.SAVINGS_KINDS) assert.equal(web.SAVINGS_KIND_LABELS[k], app.SAVINGS_KIND_LABELS[k]);
  const cases = [
    { savings_kind: "amount", savings_amount: "" },
    { savings_kind: "amount", savings_amount: 5 },
    { savings_kind: "free", regular_price: "" },
    { savings_kind: "free", regular_price: 8 },
    { savings_kind: "price", regular_price: 35, special_price: 35 },
    { savings_kind: "price", regular_price: 35, special_price: 25 },
    { savings_kind: "percent", savings_percent: 0 },
    { savings_kind: "percent", savings_percent: 100 },
    { savings_kind: "percent", savings_percent: 10, savings_cap: 0 },
    { savings_kind: "percent", savings_percent: 10, savings_cap: "" },
  ];
  for (const c of cases) assert.equal(web.savingsProblem(c), app.savingsProblem(c), JSON.stringify(c));
});

test("fixed, free and special-price benefits store their exact saving", async () => {
  const { shop } = await shopWithOwner();
  assert.equal(Number((await benefit(shop, { savings_kind: "amount", savings_amount: 5 })).savings_amount), 5);
  // "Revisado de llantas gratis" worth $8: the saving is its regular price.
  assert.equal(Number((await benefit(shop, { savings_kind: "free", regular_price: 8 })).savings_amount), 8);
  assert.equal(
    Number((await benefit(shop, { savings_kind: "price", regular_price: 35, special_price: 25.5 })).savings_amount),
    9.5,
  );
  assert.equal((await benefit(shop, { savings_kind: "percent", savings_percent: 10 })).savings_amount, null);
});

test("the database refuses a benefit whose numbers don't add up", async () => {
  const { shop } = await shopWithOwner();
  const raw = (kind, amount, regular, special, percent) =>
    db.query(
      "insert into rp_benefits(business_id,title,description,discount_label,terms,savings_kind,savings_amount,regular_price,special_price,savings_percent) values($1,'Beneficio','Descripción','10%','Condiciones',$2,$3,$4,$5,$6)",
      [shop, kind, amount, regular, special, percent],
    );
  await assert.rejects(raw("free", null, null, null, null), /precio regular/);
  await assert.rejects(raw("price", null, 20, 25, null), /menor que el regular/);
  await assert.rejects(raw("percent", null, null, null, null), /porcentaje/);
  await assert.rejects(raw("amount", null, null, null, null), /descuenta/);
  await assert.rejects(raw("percent", null, null, null, 100), /check/);
  await assert.rejects(raw("other", 5, null, null, null), /check/);
  // A free benefit can't be given a different saving by hand.
  const b = (await raw("free", 1, 8, null, null).then(() => one("select id from rp_benefits where business_id=$1 and savings_kind='free' order by created_at desc limit 1", [shop]))).id;
  await db.query("update rp_benefits set savings_amount=999 where id=$1", [b]);
  assert.equal(Number((await one("select savings_amount from rp_benefits where id=$1", [b])).savings_amount), 8);
});

test("each use keeps the saving it was redeemed with", async () => {
  const { shop, owner } = await shopWithOwner();
  const d = await driver();
  const b = await benefit(shop, { savings_kind: "free", regular_price: 8 });
  const first = await use(owner, d, b.id);
  assert.equal(Number(first.row.savings_amount), 8);
  await db.query("update rp_benefits set regular_price=12 where id=$1", [b.id]);
  const second = await use(owner, d, b.id);
  assert.equal(Number(second.row.savings_amount), 12);
  assert.equal(Number((await one("select savings_amount from rp_redemptions where id=$1", [first.row.id])).savings_amount), 8);
});

test("a percentage use has no saving until an amount exists, never a guess", async () => {
  const { shop, owner } = await shopWithOwner();
  const d = await driver();
  const b = await benefit(shop, { savings_kind: "percent", savings_percent: 10, savings_cap: 5 });
  const { row } = await use(owner, d, b.id);
  assert.equal(row.savings_amount, null);
  assert.equal(Number(row.savings_percent), 10);
  // The driver paid $45 with 10% off: the price was $50, so they saved $5.
  const saved = await one("select rp_driver_set_paid($1,$2,45) as v", [d, row.id]);
  assert.equal(Number(saved.v.savings_amount), 5);
  // Paid $90 with 10% off saves $10, but the cap is $5.
  await one("select rp_driver_set_paid($1,$2,90) as v", [d, row.id]);
  assert.equal(Number((await one("select savings_amount from rp_redemptions where id=$1", [row.id])).savings_amount), 5);
});

test("the counter's amount wins over the driver's, and only the owner can write theirs", async () => {
  const { shop, owner } = await shopWithOwner();
  const d = await driver(),
    other = await driver();
  const b = await benefit(shop, { savings_kind: "percent", savings_percent: 20 });
  const { row, token } = await use(owner, d, b.id);
  await assert.rejects(db.query("select rp_driver_set_paid($1,$2,10)", [other, row.id]), /No encontramos/);
  await one("select rp_driver_set_paid($1,$2,40)", [d, row.id]);
  assert.equal(Number((await one("select savings_amount from rp_redemptions where id=$1", [row.id])).savings_amount), 10);
  await one("select rp_set_purchase_amount($1,null,null,$2,80)", [owner, token]);
  assert.equal(Number((await one("select savings_amount from rp_redemptions where id=$1", [row.id])).savings_amount), 20);
  await assert.rejects(db.query("select rp_driver_set_paid($1,$2,10)", [d, row.id]), /ya anotó/);
  await assert.rejects(db.query("select rp_driver_set_paid($1,$2,0)", [d, row.id]), /cuánto pagaste/);
});

test("a fixed-saving use can't be changed by the driver", async () => {
  const { shop, owner } = await shopWithOwner();
  const d = await driver();
  const b = await benefit(shop, { savings_kind: "amount", savings_amount: 3 });
  const { row } = await use(owner, d, b.id);
  await assert.rejects(db.query("select rp_driver_set_paid($1,$2,100)", [d, row.id]), /ya está calculado/);
});

test("after 30 days a percentage use can't be filled in", async () => {
  const { shop, owner } = await shopWithOwner();
  const d = await driver();
  const b = await benefit(shop, { savings_kind: "percent", savings_percent: 10 });
  const { row } = await use(owner, d, b.id);
  await db.query("update rp_redemptions set redeemed_at=now()-interval '31 days' where id=$1", [row.id]);
  await assert.rejects(db.query("select rp_driver_set_paid($1,$2,45)", [d, row.id]), /Ya no se puede/);
});

test("the database and both rule copies round every percentage the same", async () => {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const samples = [];
  for (let i = 0; i < 1500; i++) {
    const paid = (Math.round(rand() * 50000) + 1) / 100;
    const percent = [5, 7.5, 10, 12.5, 15, 20, 25, 33.33, 50, 66.67, 99][i % 11];
    const cap = i % 4 === 0 ? (Math.round(rand() * 2000) + 1) / 100 : null;
    samples.push([paid, percent, cap]);
  }
  // Exact halves too: 10% of 0.45 = 0.05 exactly, 50% of 0.01 = 0.01.
  samples.push([0.45, 10, null], [0.01, 50, null], [0.09, 10, null], [1.05, 5, null]);
  const values = samples.map(([p, q, c]) => `(${p.toFixed(2)}::numeric,${q}::numeric,${c === null ? "null" : c.toFixed(2) + "::numeric"})`).join(",");
  const rows = (await db.query(`select rp_percent_savings(a,b,c)::text as s from (values ${values}) v(a,b,c)`)).rows;
  samples.forEach(([paid, percent, cap], i) => {
    const sql = Number(rows[i].s);
    assert.equal(web.percentSavings(paid, percent, cap), sql, `web ${paid} ${percent}% cap ${cap}`);
    assert.equal(app.percentSavings(paid, percent, cap), sql, `app ${paid} ${percent}% cap ${cap}`);
  });
});

test("month and total add up to the cent, in Panama's month", async () => {
  const { shop, owner } = await shopWithOwner();
  const d = await driver();
  const amounts = [0.1, 0.2, 0.3, 1.01, 2.02, 3.03, 9.99, 0.01];
  for (const a of amounts) {
    const b = await benefit(shop, { savings_kind: "amount", savings_amount: a });
    await use(owner, d, b.id);
  }
  const pct = await benefit(shop, { savings_kind: "percent", savings_percent: 10 });
  const waiting = await use(owner, d, pct.id);
  // An older use, before this month in Panama (still in UTC's month on the
  // 1st at 03:00 UTC = 22:00 the day before in Panama).
  const old = await use(owner, d, (await benefit(shop, { savings_kind: "free", regular_price: 4.44 })).id);
  await db.query(
    "update rp_redemptions set redeemed_at=(date_trunc('month',now() at time zone 'America/Panama') at time zone 'America/Panama') - interval '1 minute' where id=$1",
    [old.row.id],
  );
  const s = (await one("select rp_driver_savings($1) as v", [d])).v;
  const expected = amounts.reduce((x, a) => x + Math.round(a * 100), 0) / 100;
  assert.equal(Number(s.month_total), expected);
  assert.equal(Number(s.month_count), amounts.length + 1);
  assert.equal(Number(s.total), expected + 4.44);
  assert.equal(Number(s.count), amounts.length + 2);
  assert.equal(Number(s.missing), 1);
  await one("select rp_driver_set_paid($1,$2,90)", [d, waiting.row.id]);
  const after = (await one("select rp_driver_savings($1) as v", [d])).v;
  assert.equal(Number(after.month_total), Math.round((expected + 10) * 100) / 100);
  assert.equal(Number(after.missing), 0);
});

test("a merchant's proposal carries its saving through approval", async () => {
  const { shop, owner } = await shopWithOwner();
  const admin = await user({ full_name: "Admin" });
  await db.query("insert into rp_admin_users(user_id,is_active) values($1,true)", [admin]);
  const payload = {
    title: "Revisado gratis",
    description: "Revisión de llantas",
    discount_label: "Gratis",
    terms: "Una vez al mes",
    category: "mantenimiento",
    ...web.savingsColumns({ savings_kind: "free", regular_price: 8 }),
    monthly_limit: "",
    valid_from: "",
    valid_until: "",
  };
  const rev = (
    await one(
      "insert into rp_benefit_revisions(business_id,payload,created_by,status,compliance_version,compliance_accepted_at) values($1,$2,$3,'pending','1.2',now()) returning id",
      [shop, JSON.stringify(payload), owner],
    )
  ).id;
  await one("select rp_review_benefit($1,$2,true,'')", [admin, rev]);
  const b = await one("select b.* from rp_benefits b join rp_benefit_revisions r on r.benefit_id=b.id where r.id=$1", [rev]);
  assert.equal(b.savings_kind, "free");
  assert.equal(Number(b.regular_price), 8);
  assert.equal(Number(b.savings_amount), 8);
});

test("the driver's line on a benefit says what it is worth", () => {
  assert.equal(web.savingsLine({ savings_kind: "free", regular_price: 8 }), "Valor regular $8.00. Para ti, gratis.");
  assert.equal(
    web.savingsLine({ savings_kind: "price", regular_price: "35", special_price: "25" }),
    "Precio regular $35.00. Para ti, $25.00.",
  );
  assert.equal(web.savingsLine({ savings_kind: "percent", savings_cap: 5 }), "Ahorras hasta $5.00 por uso.");
  assert.equal(web.savingsLine({ savings_kind: "amount", savings_amount: 5 }), null);
});

test("typed amounts are read the way a driver writes them", () => {
  assert.equal(app.parseAmount("45,50"), 45.5);
  assert.equal(app.parseAmount("$ 45.5"), 45.5);
  assert.equal(app.parseAmount("45.555"), null);
  assert.equal(app.parseAmount("0"), null);
  assert.equal(app.parseAmount("abc"), null);
  assert.equal(app.parseAmount("100001"), null);
});
