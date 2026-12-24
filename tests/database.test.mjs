import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
let db;
const migrationFiles = [
  "202609080001_driver_platform.sql",
  "202609090001_qr_short_codes.sql",
  "202609100001_yappy_memberships.sql",
  "202609110001_merchant_roles.sql",
  "202609110002_access_and_review.sql",
  "202609110003_close_profile.sql",
  "202609120001_hardening_and_ops.sql",
  "202610130001_business_pins.sql",
  "202610200001_app_features.sql",
  "202611110001_annual_plan.sql",
  "202611200001_business_location.sql",
  "202612020001_business_branches.sql",
  "202612030001_rewards.sql",
  "202612030002_monthly_summary.sql",
  "202612030003_business_results.sql",
  "202612030004_admin_alerts.sql",
  "202612040001_rewards_rules.sql",
  "202612040002_test_businesses.sql",
  "202612050001_push_notifications.sql",
  "202612050002_benefit_compliance.sql",
  "202612060001_terms_and_business_requests.sql",
  "202612070001_grace_day.sql",
  "202612070002_remove_grace_day.sql",
  "202612080001_business_stats.sql",
  "202612080002_business_stats_renewals.sql",
  "202612090001_access_reset.sql",
  "202612100001_remove_businesses_benefits.sql",
  "202612120001_benefit_requests.sql",
  "202612120002_closed_login_metadata.sql",
  "202612180001_exact_savings.sql",
  "202612190001_percent_real_price.sql",
  "202612210001_audit_hardening.sql",
  "202612220001_member_recap.sql",
  "202612220002_notice_texts.sql",
  "202612220003_code_random.sql",
  "202612230001_business_owners.sql",
  "202612230002_suspended_rewards.sql",
  "202612230003_returning_drivers.sql",
];
const migrations = migrationFiles.map((name) =>
  readFileSync(
    new URL("../supabase/migrations/" + name, import.meta.url),
    "utf8",
  ),
);
before(async () => {
  db = new PGlite();
  await db.exec(
    "create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}'); create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);",
  );
  for (const [i, migration] of migrations.entries()) {
    try {
      await db.exec(migration);
    } catch (e) {
      throw new Error(
        migrationFiles[i] + ": " + e.message + " at character " + e.position,
      );
    }
  }
});
after(async () => {
  await db.close();
});
async function user(meta = {}) {
  const id = randomUUID();
  await db.query(
    "insert into auth.users(id,email,raw_user_meta_data) values($1,$3,$2)",
    [id, JSON.stringify(meta), id + "@prueba.test"],
  );
  return id;
}
async function fixture() {
  const driver = await user({ full_name: "Conductor de prueba" }),
    owner = await user({ full_name: "Comercio de prueba" });
  await db.query("update rp_profiles set status='verified' where id=$1", [
    driver,
  ]);
  await db.query("update rp_profiles set role='business' where id=$1", [owner]);
  const shop = (
    await db.query("select rp_save_business(null,$1) as id", [
      JSON.stringify({
        name: "Aliado de prueba",
        description: "Solo pruebas",
        address: "Panamá",
        category: "comida",
        owner_user_id: owner,
      }),
    ])
  ).rows[0].id;
  const benefit = (
    await db.query(
      "insert into rp_benefits(business_id,title,description,discount_label,terms,savings_amount,monthly_limit) values($1,'Beneficio de prueba','Solo pruebas','Ahorra $2','Solo pruebas',2,2) returning id",
      [shop],
    )
  ).rows[0].id;
  return { driver, owner, shop, benefit };
}
async function issue(f) {
  return (
    await db.query("select rp_issue_token($1,$2) as value", [
      f.driver,
      f.benefit,
    ])
  ).rows[0].value;
}
async function redeem(f, token) {
  return (
    await db.query("select rp_redeem_token($1,$2) as value", [f.owner, token])
  ).rows[0].value;
}
test("migration is idempotent and preserves settings", async () => {
  // With a business that already has two owners: an old file used to put back
  // the rule of only one, and the run stopped halfway.
  const f = await fixture();
  const second = await user({ full_name: "Segundo responsable" });
  await db.query("update rp_profiles set role='business' where id=$1", [second]);
  await db.query("select rp_set_business_owner($1,$2,true)", [f.shop, second]);
  for (const migration of migrations) await db.exec(migration);
  const owners = await db.query("select 1 from rp_business_members where business_id=$1 and role='owner' and is_active", [f.shop]);
  assert.equal(owners.rows.length, 2);
  assert.equal(
    (await db.query("select value from rp_settings where key='free_access'"))
      .rows[0].value,
    true,
  );
});
test("signup cannot set role or verification using metadata", async () => {
  const id = await user({
    role: "admin",
    status: "verified",
    full_name: "Usuario",
  });
  const p = (
    await db.query("select role,status from rp_profiles where id=$1", [id])
  ).rows[0];
  assert.deepEqual(p, { role: "driver", status: "pending" });
});
test("anonymous and authenticated roles cannot read private platform tables or execute privileged RPCs", async () => {
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    await assert.rejects(
      db.query("select * from rp_profiles"),
      /permission denied/,
    );
    await assert.rejects(
      db.query("select rp_rate_limit('bypass',100,10)"),
      /permission denied/,
    );
    await assert.rejects(
      db.query("select rp_issue_token($1,$2)", [randomUUID(), randomUUID()]),
      /permission denied/,
    );
    await db.exec("reset role");
  }
});
test("pending and suspended drivers cannot issue codes", async () => {
  const f = await fixture();
  for (const status of ["pending", "suspended", "rejected"]) {
    await db.query("update rp_profiles set status=$2 where id=$1", [
      f.driver,
      status,
    ]);
    await assert.rejects(issue(f), /Verifica tu cuenta/);
  }
});
test("repeated generation reuses an unexpired code", async () => {
  const f = await fixture();
  const a = await issue(f),
    b = await issue(f);
  assert.equal(a.token, b.token);
  assert.ok(new Date(a.expires_at).getTime() - Date.now() <= 120000);
});
test("short code is six hex characters and resolves to the same pending token", async () => {
  const f = await fixture();
  const a = await issue(f);
  assert.match(a.short_code, /^[0-9A-F]{6}$/);
  const resolved = (
    await db.query(
      "select token from rp_qr_tokens where short_code=$1 and status='pending'",
      [a.short_code],
    )
  ).rows[0];
  assert.equal(resolved.token, a.token);
});
test("two drivers issuing at the same time get distinct short codes", async () => {
  const f = await fixture(),
    other = await fixture();
  const a = await issue(f),
    b = await issue(other);
  assert.notEqual(a.short_code, b.short_code);
});
test("only the benefit's own business can redeem", async () => {
  const f = await fixture(),
    other = await fixture();
  const t = await issue(f);
  await assert.rejects(redeem(other, t.token), /No tienes acceso/);
  assert.equal((await redeem(f, t.token)).driver_name, "Conductor de prueba");
});
test("redemption is single-use and records savings snapshot", async () => {
  const f = await fixture(),
    t = await issue(f);
  await redeem(f, t.token);
  await assert.rejects(redeem(f, t.token), /ya fue usado/);
  await db.query("update rp_benefits set savings_amount=99 where id=$1", [
    f.benefit,
  ]);
  const rows = (
    await db.query(
      "select savings_amount from rp_redemptions where driver_id=$1",
      [f.driver],
    )
  ).rows;
  assert.equal(rows.length, 1);
  assert.equal(Number(rows[0].savings_amount), 2);
});
test("expired codes are rejected and replaced", async () => {
  const f = await fixture(),
    t = await issue(f);
  await db.query(
    "update rp_qr_tokens set expires_at=now()-interval '1 second' where token=$1",
    [t.token],
  );
  await assert.rejects(redeem(f, t.token), /venció/);
  assert.notEqual((await issue(f)).token, t.token);
});
test("monthly quota applies after confirmed redemptions", async () => {
  const f = await fixture();
  for (let i = 0; i < 2; i++) await redeem(f, (await issue(f)).token);
  await assert.rejects(issue(f), /límite/);
});
test("redemption rechecks paused business, suspended driver and benefit validity", async () => {
  const f = await fixture(),
    t = await issue(f);
  await db.query("update rp_businesses set is_active=false where id=$1", [
    f.shop,
  ]);
  await assert.rejects(redeem(f, t.token), /No tienes acceso/);
  await db.query("update rp_businesses set is_active=true where id=$1", [
    f.shop,
  ]);
  await db.query("update rp_profiles set status='suspended' where id=$1", [
    f.driver,
  ]);
  await assert.rejects(redeem(f, t.token), /no está habilitada/);
  await db.query("update rp_profiles set status='verified' where id=$1", [
    f.driver,
  ]);
  await db.query("update rp_benefits set is_active=false where id=$1", [
    f.benefit,
  ]);
  await assert.rejects(redeem(f, t.token), /no está vigente/);
  assert.equal(
    (
      await db.query("select status from rp_qr_tokens where token=$1", [
        t.token,
      ])
    ).rows[0].status,
    "pending",
  );
});
test("future or expired benefits cannot issue a code", async () => {
  const f = await fixture();
  await db.query(
    "update rp_benefits set valid_from=current_date+2 where id=$1",
    [f.benefit],
  );
  await assert.rejects(issue(f), /no está disponible/);
  await db.query(
    "update rp_benefits set valid_from=null,valid_until=current_date-2 where id=$1",
    [f.benefit],
  );
  await assert.rejects(issue(f), /no está disponible/);
});
test("verification approval changes status once and records review", async () => {
  const driver = await user();
  const id = (
    await db.query(
      "insert into rp_verifications(driver_id,photo_path) values($1,'test/photo.jpg') returning id",
      [driver],
    )
  ).rows[0].id;
  await db.query("select rp_review_verification($1,true,'Correcto')", [id]);
  assert.equal(
    (await db.query("select status from rp_profiles where id=$1", [driver]))
      .rows[0].status,
    "verified",
  );
  await assert.rejects(
    db.query("select rp_review_verification($1,false,'No')", [id]),
    /ya fue revisada/,
  );
});
test("only one pending verification per driver", async () => {
  const id = await user();
  await db.query(
    "insert into rp_verifications(driver_id,photo_path) values($1,'a.jpg')",
    [id],
  );
  await assert.rejects(
    db.query(
      "insert into rp_verifications(driver_id,photo_path) values($1,'b.jpg')",
      [id],
    ),
    /duplicate key/,
  );
});
test("durable rate limiter enforces and resets its window", async () => {
  const key = randomUUID();
  for (const expected of [true, true, false])
    assert.equal(
      (await db.query("select rp_rate_limit($1,2,60) as ok", [key])).rows[0].ok,
      expected,
    );
  await db.query(
    "update rp_rate_limits set window_start=now()-interval '61 seconds' where key=$1",
    [key],
  );
  assert.equal(
    (await db.query("select rp_rate_limit($1,2,60) as ok", [key])).rows[0].ok,
    true,
  );
});
test("free access gate is checked at issue and redemption", async () => {
  const f = await fixture(),
    t = await issue(f);
  await db.query(
    "update rp_settings set value='false' where key='free_access'",
  );
  try {
    await assert.rejects(issue(f), /membresía/);
    await assert.rejects(redeem(f, t.token), /membresía/);
  } finally {
    await db.query(
      "update rp_settings set value='true' where key='free_access'",
    );
  }
});

test("existing waitlist view is private while server retains access", async () => {
  await db.exec(
    "create view public.waitlist_ranked as select 1 as id; grant select on public.waitlist_ranked to anon,authenticated;",
  );
  const privacy = readFileSync(
    new URL(
      "../supabase/migrations/202609080002_waitlist_privacy.sql",
      import.meta.url,
    ),
    "utf8",
  );
  await db.exec(privacy);
  await db.exec(privacy);
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    try {
      await assert.rejects(
        db.query("select * from public.waitlist_ranked"),
        /permission denied/,
      );
    } finally {
      await db.exec("reset role");
    }
  }
  await db.exec("set role service_role");
  try {
    assert.equal(
      (await db.query("select * from public.waitlist_ranked")).rows.length,
      1,
    );
  } finally {
    await db.exec("reset role");
  }
});

test("payment tables and RPCs are inaccessible to browser database roles", async () => {
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    try {
      for (const table of ["rp_memberships", "rp_payment_orders"])
        await assert.rejects(
          db.query("select * from " + table),
          /permission denied/,
        );
      await assert.rejects(
        db.query(
          "select rp_apply_payment('x','E','https://www.rideperks.app')",
        ),
        /permission denied/,
      );
    } finally {
      await db.exec("reset role");
    }
  }
});
test("Yappy confirmed payment grants exactly one month, repeated callbacks are idempotent", async () => {
  const f = await fixture();
  const id = "pay" + randomUUID().replaceAll("-", "").slice(0, 12);
  await db.exec("update rp_settings set value='false' where key='free_access'");
  try {
    await db.query("select rp_create_payment($1,$2,$3)", [
      f.driver,
      id,
      "https://www.rideperks.app",
    ]);
    await assert.rejects(issue(f), /membresía/);
    await assert.rejects(
      db.query("select rp_create_payment($1,$2,$3)", [
        f.driver,
        id + "x",
        "https://www.rideperks.app",
      ]),
      /pago en proceso/,
    );
    await db.query("select rp_apply_payment($1,'E',$2)", [
      id,
      "https://www.rideperks.app",
    ]);
    const first = (
      await db.query("select * from rp_memberships where driver_id=$1", [
        f.driver,
      ])
    ).rows[0];
    assert.ok(new Date(first.valid_until) > new Date());
    await db.query("select rp_apply_payment($1,'E',$2)", [
      id,
      "https://www.rideperks.app",
    ]);
    await db.query("select rp_apply_payment($1,'C',$2)", [
      id,
      "https://www.rideperks.app",
    ]);
    const second = (
      await db.query("select * from rp_memberships where driver_id=$1", [
        f.driver,
      ])
    ).rows[0];
    assert.equal(String(first.valid_until), String(second.valid_until));
    const token = await issue(f);
    await redeem(f, token.token);
    // No grace day (#11): access ends the moment paid time ends.
    await db.query(
      "update rp_memberships set valid_until=now()-interval '1 second' where driver_id=$1",
      [f.driver],
    );
    await assert.rejects(issue(f), /membresía/);
    const after = (
      await db.query("select rp_access_state($1) as s", [f.driver])
    ).rows[0].s;
    assert.equal(after.has_access, false);
    assert.equal(after.in_grace, undefined);
  } finally {
    await db.exec(
      "update rp_settings set value='true' where key='free_access'",
    );
  }
});
test("failed notifications do not grant access; a delayed valid payment is recorded", async () => {
  const f = await fixture(),
    id = "pay" + randomUUID().replaceAll("-", "").slice(0, 12);
  await db.exec("update rp_settings set value='false' where key='free_access'");
  try {
    await db.query("select rp_create_payment($1,$2,$3)", [
      f.driver,
      id,
      "https://www.rideperks.app",
    ]);
    for (const state of ["R", "C", "X"]) {
      await db.query("select rp_apply_payment($1,$2,$3)", [
        id,
        state,
        "https://www.rideperks.app",
      ]);
      await assert.rejects(issue(f), /membresía/);
    }
    await assert.rejects(
      db.query("select rp_apply_payment($1,'E','https://bad.invalid')", [id]),
      /Dominio/,
    );
    await db.query("select rp_apply_payment($1,'E',$2)", [
      id,
      "https://www.rideperks.app",
    ]);
    assert.ok((await issue(f)).token);
  } finally {
    await db.exec(
      "update rp_settings set value='true' where key='free_access'",
    );
  }
});
test("membership renewal extends remaining time and payment cannot override driver suspension", async () => {
  const f = await fixture(),
    id = "pay" + randomUUID().replaceAll("-", "").slice(0, 12);
  await db.exec("update rp_settings set value='false' where key='free_access'");
  try {
    await db.query(
      "insert into rp_memberships(driver_id,valid_until) values($1,now()+interval '5 days')",
      [f.driver],
    );
    await db.query("select rp_create_payment($1,$2,$3)", [
      f.driver,
      id,
      "https://www.rideperks.app",
    ]);
    await db.query("select rp_apply_payment($1,'E',$2)", [
      id,
      "https://www.rideperks.app",
    ]);
    const period = (
      await db.query(
        "select period_end=(((period_start at time zone 'America/Panama')+interval '1 month') at time zone 'America/Panama') as correct, period_start>now() as preserves from rp_payment_orders where id=$1",
        [id],
      )
    ).rows[0];
    assert.equal(period.correct, true);
    assert.equal(period.preserves, true);
    await db.query("update rp_profiles set status='suspended' where id=$1", [
      f.driver,
    ]);
    await assert.rejects(issue(f), /Verifica/);
  } finally {
    await db.exec(
      "update rp_settings set value='true' where key='free_access'",
    );
  }
});

test("merchant staff can preview and redeem but cannot read statistics; revoked staff cannot redeem", async () => {
  const f = await fixture(),
    staff = await user({ full_name: "Personal" });
  await db.query("update rp_profiles set role='business' where id=$1", [staff]);
  await db.query(
    "insert into rp_business_members(business_id,user_id,role) values($1,$2,'staff')",
    [f.shop, staff],
  );
  const code = await issue(f);
  const preview = await db.query("select rp_preview_token($1,$2) as value", [
    staff,
    code.token,
  ]);
  assert.equal(preview.rows[0].value.benefit_title, "Beneficio de prueba");
  assert.equal(
    (
      await db.query(
        "select count(*) as n from rp_redemptions where driver_id=$1",
        [f.driver],
      )
    ).rows[0].n,
    0,
  );
  await assert.rejects(
    db.query("select rp_business_stats($1,$2,now()-interval '7 days',now())", [
      staff,
      f.shop,
    ]),
    /No autorizado/,
  );
  await db.query(
    "update rp_business_members set is_active=false where business_id=$1 and user_id=$2",
    [f.shop, staff],
  );
  await assert.rejects(
    db.query("select rp_redeem_token($1,$2)", [staff, code.token]),
    /No tienes acceso/,
  );
  await db.query(
    "update rp_business_members set is_active=true where business_id=$1 and user_id=$2",
    [f.shop, staff],
  );
  await db.query("select rp_redeem_token($1,$2)", [staff, code.token]);
  assert.equal(
    (
      await db.query(
        "select redeemed_by from rp_redemptions where driver_id=$1",
        [f.driver],
      )
    ).rows[0].redeemed_by,
    staff,
  );
  const stats = (
    await db.query(
      "select rp_business_stats($1,$2,now()-interval '7 days',now()+interval '1 second') as value",
      [f.owner, f.shop],
    )
  ).rows[0].value;
  assert.equal(stats.uses, 1);
  assert.equal(stats.drivers, 1);
  assert.equal(stats.savings, 2);
});
test("merchant invitations are single-use and cannot be accepted by drivers", async () => {
  const f = await fixture(),
    staff = await user();
  await db.query("update rp_profiles set role='business' where id=$1", [staff]);
  const hash = randomUUID();
  await db.query(
    "insert into rp_business_invites(business_id,token_hash,created_by) values($1,$2,$3)",
    [f.shop, hash, f.owner],
  );
  await assert.rejects(
    db.query("select rp_accept_business_invite($1,$2)", [f.driver, hash]),
    /cuenta de comercio/,
  );
  await db.query("select rp_accept_business_invite($1,$2)", [staff, hash]);
  await assert.rejects(
    db.query("select rp_accept_business_invite($1,$2)", [staff, hash]),
    /utilizada/,
  );
});

async function adminActor() {
  const id = await user({ full_name: "Administrador" });
  await db.query("insert into rp_admin_users(user_id) values($1)", [id]);
  return id;
}
async function grant(
  admin,
  driver,
  kind,
  end = null,
  days = 0,
  months = 0,
  action = "grant",
) {
  return db.query(
    "select rp_manage_access($1,$2,$3,$4,$5,$6,$7,'Prueba de acceso')",
    [admin, driver, action, kind, end, days, months],
  );
}
test("manual access requires a named admin and preserves suspension across grants and payments", async () => {
  const f = await fixture(),
    admin = await adminActor();
  await db.exec("update rp_settings set value='false' where key='free_access'");
  await assert.rejects(grant(f.owner, f.driver, "lifetime"), /administrador/);
  await grant(
    admin,
    f.driver,
    "trial",
    new Date(Date.now() + 3 * 86400000).toISOString(),
  );
  assert.equal(
    (await db.query("select rp_has_access($1) as yes", [f.driver])).rows[0].yes,
    true,
  );
  await grant(admin, f.driver, "trial", null, 0, 0, "suspend");
  await grant(admin, f.driver, "lifetime");
  assert.equal(
    (await db.query("select rp_has_access($1) as yes", [f.driver])).rows[0].yes,
    false,
  );
  await assert.rejects(
    db.query(
      "select rp_create_payment($1,'blockedOrder','https://www.rideperks.app')",
      [f.driver],
    ),
    /suspendido/,
  );
  await db.query(
    "insert into rp_payment_orders(id,driver_id,domain) values('lateAccessPay',$1,'https://www.rideperks.app')",
    [f.driver],
  );
  await db.query(
    "select rp_apply_payment('lateAccessPay','E','https://www.rideperks.app')",
  );
  assert.equal(
    (await db.query("select rp_has_access($1) as yes", [f.driver])).rows[0].yes,
    false,
  );
  await grant(admin, f.driver, "trial", null, 0, 0, "resume");
  assert.equal(
    (await db.query("select rp_access_state($1) as state", [f.driver])).rows[0]
      .state.lifetime,
    true,
  );
  await assert.rejects(
    db.query(
      "select rp_create_payment($1,'noLifetimePay','https://www.rideperks.app')",
      [f.driver],
    ),
    /permanente/,
  );
  const audit = await db.query(
    "select actor_id from rp_admin_audit where subject_id=$1 and action='access.grant'",
    [f.driver],
  );
  assert.equal(audit.rows.length, 2);
  assert.ok(audit.rows.every((r) => r.actor_id === admin));
  await db.exec("update rp_settings set value='true' where key='free_access'");
});
test("resetting a driver to a regular account removes grants and blocks but keeps paid time", async () => {
  const f = await fixture(),
    paid = await fixture(),
    admin = await adminActor();
  await db.exec("update rp_settings set value='false' where key='free_access'");
  const state = async (driver) =>
    (await db.query("select rp_access_state($1) as s", [driver])).rows[0].s;
  // Lifetime, suspended, plus days earned with points.
  await grant(admin, f.driver, "lifetime");
  await assert.rejects(grant(admin, f.driver, "lifetime"), /permanente/);
  await grant(admin, f.driver, "trial", null, 0, 0, "suspend");
  await db.query(
    "insert into rp_access_grants(driver_id,kind,starts_at,ends_at,reason) values($1,'reward',now(),now()+interval '7 days','Prueba de canje')",
    [f.driver],
  );
  await grant(admin, f.driver, "trial", null, 0, 0, "reset");
  const after = await state(f.driver);
  assert.equal(after.lifetime, false);
  assert.equal(after.status, "enabled");
  assert.equal(after.has_access, false);
  assert.equal(after.valid_until, null);
  assert.equal(
    (
      await db.query(
        "select count(*)::int n from rp_access_grants where driver_id=$1 and status='active'",
        [f.driver],
      )
    ).rows[0].n,
    0,
  );
  // Now the driver can pay like anyone who never had a membership.
  await db.query(
    "select rp_create_payment($1,'afterResetPay','https://www.rideperks.app')",
    [f.driver],
  );
  const audit = await db.query(
    "select actor_id,detail from rp_admin_audit where subject_id=$1 and action='access.reset'",
    [f.driver],
  );
  assert.equal(audit.rows.length, 1);
  assert.equal(audit.rows[0].actor_id, admin);
  assert.equal(audit.rows[0].detail.removed_grants, 2);
  // A regular account has nothing to reset.
  await assert.rejects(
    grant(admin, f.driver, "trial", null, 0, 0, "reset"),
    /ya es regular/,
  );
  // Paid time is never taken away.
  await db.query(
    "insert into rp_memberships(driver_id,valid_until) values($1,now()+interval '20 days')",
    [paid.driver],
  );
  await grant(admin, paid.driver, "lifetime");
  await grant(admin, paid.driver, "trial", null, 0, 0, "reset");
  const kept = await state(paid.driver);
  assert.equal(kept.lifetime, false);
  assert.equal(kept.has_access, true);
  assert.ok(new Date(kept.valid_until).getTime() > Date.now() + 19 * 86400000);
  await db.exec("update rp_settings set value='true' where key='free_access'");
});
test("extensions preserve existing paid time and invalid durations cannot grant access", async () => {
  const f = await fixture(),
    admin = await adminActor();
  await db.query(
    "insert into rp_memberships(driver_id,valid_until) values($1,now()+interval '5 days')",
    [f.driver],
  );
  await grant(admin, f.driver, "extension", null, 7, 0);
  const state = (
    await db.query("select rp_access_state($1) as state", [f.driver])
  ).rows[0].state;
  assert.ok(
    new Date(state.valid_until).getTime() > Date.now() + 11.9 * 86400000,
  );
  await assert.rejects(
    grant(admin, f.driver, "extension", null, -1, 0),
    /válidos/,
  );
  await assert.rejects(grant(admin, f.driver, "trial", "2020-01-01"), /futura/);
  assert.ok(
    (
      await db.query(
        "select valid_until from rp_memberships where driver_id=$1",
        [f.driver],
      )
    ).rows[0].valid_until,
  );
});
test("draft benefit revisions never change published data and approval is single-use", async () => {
  const f = await fixture(),
    admin = await adminActor();
  const payload = {
    title: "Oferta revisada",
    description: "Descripción de la oferta",
    discount_label: "Descuento nuevo",
    terms: "Condiciones nuevas",
    category: "comida",
    savings_amount: 3,
    monthly_limit: 2,
    valid_from: "",
    valid_until: "",
  };
  const id = (
    await db.query(
      "insert into rp_benefit_revisions(business_id,benefit_id,payload,created_by,status,compliance_version,compliance_accepted_at) values($1,$2,$3,$4,'pending','1.0',now()) returning id",
      [f.shop, f.benefit, JSON.stringify(payload), f.owner],
    )
  ).rows[0].id;
  assert.equal(
    (await db.query("select title from rp_benefits where id=$1", [f.benefit]))
      .rows[0].title,
    "Beneficio de prueba",
  );
  await assert.rejects(
    db.query("select rp_review_benefit($1,$2,true,'')", [f.owner, id]),
    /administrador/,
  );
  await db.query("select rp_review_benefit($1,$2,true,'')", [admin, id]);
  assert.equal(
    (await db.query("select title from rp_benefits where id=$1", [f.benefit]))
      .rows[0].title,
    "Oferta revisada",
  );
  await assert.rejects(
    db.query("select rp_review_benefit($1,$2,true,'')", [admin, id]),
    /pendiente/,
  );
});
test("new management tables and functions cannot be accessed by browser roles", async () => {
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    for (const table of [
      "rp_business_members",
      "rp_business_invites",
      "rp_benefit_revisions",
      "rp_admin_users",
      "rp_access_grants",
      "rp_access_controls",
    ])
      await assert.rejects(
        db.query("select * from " + table),
        /permission denied/,
      );
    await assert.rejects(
      db.query("select rp_access_state($1)", [randomUUID()]),
      /permission denied/,
    );
    await db.exec("reset role");
  }
});
test("closing a profile scrubs personal data, revokes staff access and preserves redemption history", async () => {
  const f = await fixture(),
    staff = await user({ full_name: "Personal" });
  await db.query("update rp_profiles set role='business' where id=$1", [
    staff,
  ]);
  await db.query(
    "insert into rp_business_members(business_id,user_id,role) values($1,$2,'staff')",
    [f.shop, staff],
  );
  const code = await issue(f);
  await redeem(f, code.token);
  await assert.rejects(
    db.query("select rp_close_profile($1,$2)", [f.driver, "  "]),
    /motivo/,
  );
  await db.query("select rp_close_profile($1,$2)", [
    f.driver,
    "Solicitud de privacidad del conductor.",
  ]);
  const closed = (
    await db.query(
      "select full_name,phone,platform,status,closed_at from rp_profiles where id=$1",
      [f.driver],
    )
  ).rows[0];
  assert.equal(closed.full_name, "");
  assert.equal(closed.phone, null);
  assert.equal(closed.platform, null);
  assert.equal(closed.status, "suspended");
  assert.ok(closed.closed_at);
  assert.equal(
    (
      await db.query(
        "select count(*) as n from rp_redemptions where driver_id=$1",
        [f.driver],
      )
    ).rows[0].n,
    1,
  );
  await db.query("select rp_close_profile($1,$2)", [
    staff,
    "Solicitud de privacidad del personal.",
  ]);
  assert.equal(
    (
      await db.query(
        "select is_active from rp_business_members where business_id=$1 and user_id=$2",
        [f.shop, staff],
      )
    ).rows[0].is_active,
    false,
  );
  await assert.rejects(
    db.query("select rp_close_profile($1,$2)", [randomUUID(), "Cuenta inexistente."]),
    /inexistente/,
  );
});

test("only business accounts can be linked as a business owner", async () => {
  const driver = await user({ full_name: "Solo conductor" });
  await assert.rejects(
    db.query("select rp_save_business(null,$1)", [
      JSON.stringify({
        name: "Comercio X",
        description: "",
        address: "Panamá",
        category: "comida",
        owner_user_id: driver,
      }),
    ]),
    /cuenta de comercio/,
  );
  assert.equal(
    (await db.query("select role from rp_profiles where id=$1", [driver]))
      .rows[0].role,
    "driver",
  );
});
test("business name changes wait for admin review and apply once", async () => {
  const f = await fixture(),
    admin = await adminActor();
  const id = (
    await db.query(
      "insert into rp_business_changes(business_id,payload,created_by) values($1,$2,$3) returning id",
      [
        f.shop,
        JSON.stringify({ name: "Nuevo nombre", address: "Otra dirección", category: "salud" }),
        f.owner,
      ],
    )
  ).rows[0].id;
  assert.equal(
    (await db.query("select name from rp_businesses where id=$1", [f.shop]))
      .rows[0].name,
    "Aliado de prueba",
  );
  await assert.rejects(
    db.query("select rp_review_business_change($1,$2,true,'')", [f.owner, id]),
    /administrador/,
  );
  await db.query("select rp_review_business_change($1,$2,true,'')", [admin, id]);
  assert.equal(
    (await db.query("select name,category from rp_businesses where id=$1", [f.shop]))
      .rows[0].name,
    "Nuevo nombre",
  );
  await assert.rejects(
    db.query("select rp_review_business_change($1,$2,true,'')", [admin, id]),
    /pendiente/,
  );
});
test("stale pending orders expire and an admin can credit an order manually", async () => {
  const f = await fixture(),
    admin = await adminActor(),
    id = "pay" + randomUUID().replaceAll("-", "").slice(0, 12);
  await db.exec("update rp_settings set value='false' where key='free_access'");
  try {
    await db.query("select rp_create_payment($1,$2,$3)", [
      f.driver,
      id,
      "https://www.rideperks.app",
    ]);
    await db.query(
      "update rp_payment_orders set created_at=now()-interval '25 hours' where id=$1",
      [id],
    );
    assert.ok(
      (await db.query("select rp_expire_stale_orders() as n")).rows[0].n >= 1,
    );
    assert.equal(
      (await db.query("select status from rp_payment_orders where id=$1", [id]))
        .rows[0].status,
      "expired",
    );
    await assert.rejects(
      db.query("select rp_credit_payment($1,$2,'Yappy confirmó')", [f.owner, id]),
      /administrador/,
    );
    await db.query("select rp_credit_payment($1,$2,'Yappy confirmó')", [admin, id]);
    assert.equal(
      (await db.query("select rp_has_access($1) as yes", [f.driver])).rows[0].yes,
      true,
    );
    await assert.rejects(
      db.query("select rp_credit_payment($1,$2,'Otra vez')", [admin, id]),
      /ya está pagada/,
    );
  } finally {
    await db.exec("update rp_settings set value='true' where key='free_access'");
  }
});
test("a business PIN redeems only that business's codes and stops working once changed", async () => {
  const f = await fixture(),
    other = await fixture(),
    hash = "a".repeat(64);
  const version = async (shop) =>
    (await db.query("select pin_version from rp_businesses where id=$1", [shop]))
      .rows[0].pin_version;
  const pinRedeem = (shop, v, token) =>
    db.query("select rp_redeem_token_pin($1,$2,$3) as value", [shop, v, token]);
  // No PIN set: a session for that business can't exist.
  await assert.rejects(pinRedeem(f.shop, 0, (await issue(f)).token), /PIN ya no es válido/);
  await db.query("select rp_set_business_pin($1,$2)", [f.shop, hash]);
  await assert.rejects(
    db.query("select rp_set_business_pin($1,$2)", [other.shop, hash]),
    /otro comercio/,
  );
  await assert.rejects(
    db.query("select rp_set_business_pin($1,'1234')", [f.shop]),
    /PIN inválido/,
  );
  const v = await version(f.shop);
  await assert.rejects(
    pinRedeem(f.shop, v, (await issue(other)).token),
    /otro comercio/,
  );
  const code = await issue(f);
  const result = (await pinRedeem(f.shop, v, code.token)).rows[0].value;
  assert.equal(result.benefit_title, "Beneficio de prueba");
  assert.equal(result.discount_label, "Ahorra $2");
  const row = (
    await db.query(
      "select redeemed_by,redeemed_via,business_id from rp_redemptions where driver_id=$1",
      [f.driver],
    )
  ).rows[0];
  assert.equal(row.redeemed_by, null);
  assert.equal(row.redeemed_via, "pin");
  assert.equal(row.business_id, f.shop);
  await assert.rejects(pinRedeem(f.shop, v, code.token), /ya fue usado/);
  // PIN redemptions count in the owner's statistics like any other.
  const stats = (
    await db.query(
      "select rp_business_stats($1,$2,now()-interval '7 days',now()+interval '1 second') as value",
      [f.owner, f.shop],
    )
  ).rows[0].value;
  assert.equal(stats.uses, 1);
  // Changing the PIN, removing it or pausing the business signs out old sessions.
  await db.query("select rp_set_business_pin($1,$2)", [f.shop, "b".repeat(64)]);
  await assert.rejects(pinRedeem(f.shop, v, (await issue(f)).token), /PIN ya no es válido/);
  const v2 = await version(f.shop);
  await db.query("update rp_businesses set is_active=false where id=$1", [f.shop]);
  await assert.rejects(pinRedeem(f.shop, v2, (await issue(other)).token), /PIN ya no es válido/);
  await db.query("update rp_businesses set is_active=true where id=$1", [f.shop]);
  await db.query("select rp_set_business_pin($1,null)", [f.shop]);
  assert.equal(
    (await db.query("select pin_hash from rp_businesses where id=$1", [f.shop]))
      .rows[0].pin_hash,
    null,
  );
  await assert.rejects(
    pinRedeem(f.shop, await version(f.shop), (await issue(f)).token),
    /PIN ya no es válido/,
  );
  // The freed PIN can now be given to another business.
  await db.query("select rp_set_business_pin($1,$2)", [other.shop, hash]);
});
test("business PIN functions are inaccessible to browser database roles", async () => {
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    await assert.rejects(
      db.query("select rp_set_business_pin($1,null)", [randomUUID()]),
      /permission denied/,
    );
    await assert.rejects(
      db.query("select rp_redeem_token_pin($1,0,$2)", [randomUUID(), randomUUID()]),
      /permission denied/,
    );
    await db.exec("reset role");
  }
});
async function notifications(userId) {
  return (
    await db.query(
      "select kind,title,body,href,read_at from rp_notifications where user_id=$1 order by created_at",
      [userId],
    )
  ).rows;
}
test("new accounts start without onboarding", async () => {
  const id = await user({ full_name: "Nuevo" });
  assert.equal(
    (await db.query("select onboarded_at from rp_profiles where id=$1", [id]))
      .rows[0].onboarded_at,
    null,
  );
});
test("redemptions, verifications and reviews notify the right person", async () => {
  const f = await fixture();
  await redeem(f, (await issue(f)).token);
  const [used] = await notifications(f.driver);
  assert.equal(used.kind, "redemption");
  assert.equal(used.title, "Ahorraste $2.00");
  assert.equal(used.body, "Beneficio de prueba en Aliado de prueba. Cuéntanos cómo te fue.");
  assert.equal(used.href, "/driver/history");
  assert.equal((await notifications(f.owner)).length, 0);

  const driver = await user();
  const v = (
    await db.query(
      "insert into rp_verifications(driver_id,photo_path) values($1,'x.jpg') returning id",
      [driver],
    )
  ).rows[0].id;
  await db.query("select rp_review_verification($1,false,'Falta tu nombre')", [v]);
  const [rejected] = await notifications(driver);
  assert.equal(rejected.kind, "verification");
  assert.equal(rejected.body, "Falta tu nombre");

  const admin = await adminActor();
  const revision = (
    await db.query(
      "insert into rp_benefit_revisions(business_id,payload,status,created_by,compliance_version,compliance_accepted_at) values($1,$2,'pending',$3,'1.0',now()) returning id",
      [
        f.shop,
        JSON.stringify({
          title: "Café gratis",
          description: "Solo pruebas",
          discount_label: "Café",
          terms: "Solo pruebas",
          category: "comida",
          savings_amount: "",
          monthly_limit: "",
          valid_from: "",
          valid_until: "",
        }),
        f.owner,
      ],
    )
  ).rows[0].id;
  await db.query("select rp_review_benefit($1,$2,true,'')", [admin, revision]);
  const owner = await notifications(f.owner);
  assert.equal(owner.length, 1);
  assert.equal(owner[0].title, "Beneficio aprobado: Café gratis");
});
test("an approved verification says the next step", async () => {
  const approve = async () => {
    const driver = await user();
    const v = (
      await db.query("insert into rp_verifications(driver_id,photo_path) values($1,'x.jpg') returning id", [driver])
    ).rows[0].id;
    await db.query("select rp_review_verification($1,true,'')", [v]);
    return (await notifications(driver))[0];
  };
  // Free access: straight to the benefits.
  const free = await approve();
  assert.equal(free.title, "Ya estás verificado");
  assert.equal(free.href, "/driver/benefits");
  await db.exec("update rp_settings set value='false' where key='free_access'");
  try {
    const paying = await approve();
    assert.equal(paying.body, "Activa tu membresía y usa tu primer beneficio.");
    assert.equal(paying.href, "/driver/membership?pagar=1");
  } finally {
    await db.exec("update rp_settings set value='true' where key='free_access'");
  }
});
test("a confirmed payment notifies once", async () => {
  const f = await fixture();
  const id = "ntf" + randomUUID().replaceAll("-", "").slice(0, 12);
  await db.exec("update rp_settings set value='false' where key='free_access'");
  try {
    await db.query(
      "select rp_create_payment($1,$2,'https://www.rideperks.app')",
      [f.driver, id],
    );
    await db.query("select rp_apply_payment($1,'E','https://www.rideperks.app')", [id]);
    await db.query("select rp_apply_payment($1,'E','https://www.rideperks.app')", [id]);
    const paid = (await notifications(f.driver)).filter(
      (n) => n.kind === "payment",
    );
    assert.equal(paid.length, 1);
    assert.equal(paid[0].title, "Tu membresía está activa");
    assert.match(paid[0].body, /^Recibimos tu pago\. Vale hasta el \d{1,2} de [a-z]+ de \d{4}\.$/);
  } finally {
    await db.exec("update rp_settings set value='true' where key='free_access'");
  }
});
test("announcements need a named admin and reach only their audience", async () => {
  const f = await fixture();
  const closed = await user();
  await db.query("update rp_profiles set role='business' where id=$1", [closed]);
  await db.query("select rp_close_profile($1,'Prueba de cierre')", [closed]);
  await assert.rejects(
    db.query(
      "select rp_send_announcement($1,'Hola','Mensaje','/driver/benefits','drivers')",
      [f.driver],
    ),
    /administrador/,
  );
  const admin = await adminActor();
  await assert.rejects(
    db.query(
      "select rp_send_announcement($1,'Hola','Mensaje','https://evil.example','drivers')",
      [admin],
    ),
    /ruta de RidePerks/,
  );
  const sent = (
    await db.query(
      "select rp_send_announcement($1,'Nuevos aliados','Ya hay más comercios.','/business','businesses') as n",
      [admin],
    )
  ).rows[0].n;
  const businesses = (
    await db.query(
      "select count(*)::int as n from rp_profiles where role='business' and closed_at is null",
    )
  ).rows[0].n;
  assert.equal(sent, businesses);
  const kinds = async (id) =>
    (await notifications(id)).filter((n) => n.kind === "announcement").length;
  assert.equal(await kinds(f.driver), 0);
  assert.equal(await kinds(f.owner), 1);
  assert.equal(await kinds(closed), 0);
});
test("feedback is once per own redemption and within 30 days", async () => {
  const f = await fixture();
  await redeem(f, (await issue(f)).token);
  const r = (
    await db.query("select id from rp_redemptions where driver_id=$1", [f.driver])
  ).rows[0].id;
  const other = await user();
  await assert.rejects(
    db.query("select rp_leave_feedback($1,$2,5,true,'')", [other, r]),
    /inexistente/,
  );
  await assert.rejects(
    db.query("select rp_leave_feedback($1,$2,6,true,'')", [f.driver, r]),
    /estrellas/,
  );
  await db.query(
    "select rp_leave_feedback($1,$2,2,false,'No me lo aplicaron')",
    [f.driver, r],
  );
  await assert.rejects(
    db.query("select rp_leave_feedback($1,$2,5,true,'')", [f.driver, r]),
    /Ya calificaste/,
  );
  const saved = (
    await db.query(
      "select business_id,rating,applied from rp_redemption_feedback where redemption_id=$1",
      [r],
    )
  ).rows[0];
  assert.deepEqual(saved, { business_id: f.shop, rating: 2, applied: false });
  await redeem(f, (await issue(f)).token);
  const old = (
    await db.query(
      "update rp_redemptions set redeemed_at=now()-interval '31 days' where driver_id=$1 and id<>$2 returning id",
      [f.driver, r],
    )
  ).rows[0].id;
  await assert.rejects(
    db.query("select rp_leave_feedback($1,$2,4,true,'')", [f.driver, old]),
    /plazo/,
  );
  const metrics = (await db.query("select rp_admin_metrics() as m")).rows[0].m;
  assert.ok(metrics.not_applied >= 1);
  assert.equal(metrics.uses_daily.length, 30);
  assert.equal(metrics.signups_daily.length, 30);
});
test("closing an account removes favorites, notifications and feedback comments", async () => {
  const f = await fixture();
  await redeem(f, (await issue(f)).token);
  const r = (
    await db.query("select id from rp_redemptions where driver_id=$1", [f.driver])
  ).rows[0].id;
  await db.query("select rp_leave_feedback($1,$2,4,true,'Muy bien')", [f.driver, r]);
  await db.query(
    "insert into rp_favorite_benefits(driver_id,benefit_id) values($1,$2)",
    [f.driver, f.benefit],
  );
  await db.query(
    "insert into rp_favorite_businesses(driver_id,business_id) values($1,$2)",
    [f.driver, f.shop],
  );
  await db.query("select rp_close_profile($1,'Solicitud del usuario')", [f.driver]);
  for (const table of ["rp_favorite_benefits", "rp_favorite_businesses"])
    assert.equal(
      (
        await db.query(
          `select count(*)::int as n from ${table} where driver_id=$1`,
          [f.driver],
        )
      ).rows[0].n,
      0,
    );
  assert.equal((await notifications(f.driver)).length, 0);
  const kept = (
    await db.query(
      "select rating,comment from rp_redemption_feedback where redemption_id=$1",
      [r],
    )
  ).rows[0];
  assert.deepEqual(kept, { rating: 4, comment: "" });
});
test("hours must be seven days and photos are capped", async () => {
  const f = await fixture();
  await assert.rejects(
    db.query("update rp_businesses set hours='[null]' where id=$1", [f.shop]),
    /hours_shape/,
  );
  await db.query("update rp_businesses set hours=$2 where id=$1", [
    f.shop,
    JSON.stringify([null, ["08:00", "17:00"], null, null, null, null, ["00:00", "24:00"]]),
  ]);
  await assert.rejects(
    db.query(
      "update rp_businesses set photo_paths=array['1','2','3','4','5','6','7'] where id=$1",
      [f.shop],
    ),
    /photo_count/,
  );
});
test("new feature tables and functions are closed to browser roles", async () => {
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    for (const table of [
      "rp_notifications",
      "rp_announcements",
      "rp_favorite_benefits",
      "rp_favorite_businesses",
      "rp_redemption_feedback",
    ])
      await assert.rejects(db.query(`select * from ${table}`), /permission denied/);
    await assert.rejects(db.query("select rp_admin_metrics()"), /permission denied/);
    await assert.rejects(
      db.query("select rp_leave_feedback($1,$2,5,true,'')", [randomUUID(), randomUUID()]),
      /permission denied/,
    );
    await db.exec("reset role");
  }
});
test("the annual plan charges $150 once and grants twelve months; the old call stays monthly", async () => {
  const f = await fixture();
  const annual = "ann" + randomUUID().replaceAll("-", "").slice(0, 12);
  const legacy = "leg" + randomUUID().replaceAll("-", "").slice(0, 12);
  const domain = "https://www.rideperks.app";
  await db.exec("update rp_settings set value='false' where key='free_access'");
  try {
    await assert.rejects(
      db.query("select rp_create_payment($1,$2,$3,'weekly')", [f.driver, annual, domain]),
      /Plan inválido/,
    );
    await db.query("select rp_create_payment($1,$2,$3,'annual')", [f.driver, annual, domain]);
    const order = (
      await db.query("select plan,amount_cents from rp_payment_orders where id=$1", [annual])
    ).rows[0];
    assert.deepEqual(order, { plan: "annual", amount_cents: 15000 });
    await assert.rejects(
      db.query("update rp_payment_orders set amount_cents=1500 where id=$1", [annual]),
      /amount_plan_check/,
    );
    await db.query("select rp_apply_payment($1,'E',$2)", [annual, domain]);
    const paid = (
      await db.query(
        "select period_start,period_end from rp_payment_orders where id=$1",
        [annual],
      )
    ).rows[0];
    const months =
      (paid.period_end.getUTCFullYear() - paid.period_start.getUTCFullYear()) * 12 +
      paid.period_end.getUTCMonth() -
      paid.period_start.getUTCMonth();
    assert.equal(months, 12);
    // A year of access cannot be renewed until its last seven days.
    await assert.rejects(
      db.query("select rp_create_payment($1,$2,$3)", [f.driver, legacy, domain]),
      /últimos 7 días/,
    );
    await db.query(
      "update rp_memberships set valid_until=now()+interval '2 days' where driver_id=$1",
      [f.driver],
    );
    await db.query("select rp_create_payment($1,$2,$3)", [f.driver, legacy, domain]);
    assert.deepEqual(
      (await db.query("select plan,amount_cents from rp_payment_orders where id=$1", [legacy]))
        .rows[0],
      { plan: "monthly", amount_cents: 1500 },
    );
  } finally {
    await db.exec("update rp_settings set value='true' where key='free_access'");
  }
});
test("a business point on the map must be inside Panama and can be removed", async () => {
  const f = await fixture();
  const place = (lat, lng) =>
    db.query("update rp_businesses set latitude=$2,longitude=$3 where id=$1", [
      f.shop,
      lat,
      lng,
    ]);
  await place(8.98, -79.52);
  await assert.rejects(place(40.4, -3.7), /rp_businesses_location_check/);
  await assert.rejects(place(8.98, -79.52 * -1), /rp_businesses_location_check/);
  assert.deepEqual(
    (await db.query("select latitude,longitude from rp_businesses where id=$1", [f.shop]))
      .rows[0],
    { latitude: 8.98, longitude: -79.52 },
  );
  await place(null, null);
});
test("half a map point is refused now that the location check is fixed", async () => {
  const f = await fixture();
  const place = (lat, lng) =>
    db.query("update rp_businesses set latitude=$2,longitude=$3 where id=$1", [f.shop, lat, lng]);
  await assert.rejects(place(8.98, null), /rp_businesses_location_check/);
  await assert.rejects(place(null, -79.52), /rp_businesses_location_check/);
});
test("branches are a short list of addresses with optional points inside Panama", async () => {
  const f = await fixture();
  const save = (value) =>
    db.query("update rp_businesses set branches=$2 where id=$1", [f.shop, JSON.stringify(value)]);
  await save([
    { label: "Costa del Este", address: "Av. Centenario", latitude: 9.01, longitude: -79.47 },
    { label: null, address: "Vía España" },
    { address: "Calle 50", latitude: null, longitude: null },
  ]);
  assert.equal(
    (await db.query("select jsonb_array_length(branches) n from rp_businesses where id=$1", [f.shop]))
      .rows[0].n,
    3,
  );
  for (const bad of [
    [{ address: "x" }],
    [{ label: "Sin dirección" }],
    [{ address: "Vía España", latitude: 9.0 }],
    [{ address: "Vía España", latitude: 40.4, longitude: -3.7 }],
    [{ address: "Vía España", latitude: "9", longitude: "-79.5" }],
    [{ address: "Vía España", label: "x".repeat(61) }],
    Array.from({ length: 11 }, () => ({ address: "Vía España" })),
    { address: "Vía España" },
  ])
    await assert.rejects(save(bad), /rp_businesses_branches_check/);
  await save([]);
});
const DOMAIN = "https://www.rideperks.app";
async function pay(driver, plan = "monthly") {
  const id = "pay" + randomUUID().replaceAll("-", "").slice(0, 12);
  await db.query("select rp_create_payment($1,$2,$3,$4)", [driver, id, DOMAIN, plan]);
  await db.query("select rp_apply_payment($1,'E',$2)", [id, DOMAIN]);
  return id;
}
const points = async (driver, reason) =>
  Number(
    (
      await db.query(
        "select coalesce(sum(points),0) n from rp_points where driver_id=$1 and ($2::text is null or reason=$2)",
        [driver, reason ?? null],
      )
    ).rows[0].n,
  );
test("a referral pays the inviter one month and points on the invited driver's first payment", async () => {
  const a = await fixture(),
    b = await fixture();
  const code = (await db.query("select rp_referral_code($1) c", [a.driver])).rows[0].c;
  assert.match(code, /^[A-Z2-9]{6}$/);
  assert.equal((await db.query("select rp_referral_code($1) c", [a.driver])).rows[0].c, code);
  await assert.rejects(db.query("select rp_referral_code($1)", [a.owner]), /Solo los conductores/);
  await assert.rejects(db.query("select rp_set_referral($1,$2)", [a.driver, code]), /propio código/);
  await assert.rejects(db.query("select rp_set_referral($1,'ZZ-ZZZZ')", [b.driver]), /no existe/);
  await db.query("select rp_set_referral($1,$2)", [
    b.driver,
    code.toLowerCase().slice(0, 3) + "-" + code.slice(3),
  ]);
  await assert.rejects(db.query("select rp_set_referral($1,$2)", [b.driver, code]), /Ya registraste/);
  await db.exec("update rp_settings set value='false' where key='free_access'");
  try {
    const order = await pay(b.driver);
    await db.query("select rp_apply_payment($1,'E',$2)", [order, DOMAIN]);
    const grants = (
      await db.query(
        "select kind,created_by,ends_at>now()+interval '27 days' as month from rp_access_grants where driver_id=$1",
        [a.driver],
      )
    ).rows;
    assert.deepEqual(grants, [{ kind: "referral", created_by: null, month: true }]);
    assert.equal(await points(a.driver, "referral"), 100);
    assert.equal(await points(b.driver, "renewal"), 25);
    assert.ok(
      (await db.query("select rewarded_at from rp_referrals where referred_id=$1", [b.driver])).rows[0]
        .rewarded_at,
    );
    assert.equal(
      (
        await db.query(
          "select count(*)::int n from rp_notifications where user_id=$1 and kind='reward'",
          [a.driver],
        )
      ).rows[0].n,
      1,
    );
    // A code is added once, and only before the first payment.
    const c = await fixture();
    const other = (await db.query("select rp_referral_code($1) c", [c.driver])).rows[0].c;
    await assert.rejects(db.query("select rp_set_referral($1,$2)", [b.driver, other]), /Ya registraste/);
    await pay(c.driver, "annual");
    assert.equal(await points(c.driver, "renewal"), 300);
    await assert.rejects(
      db.query("select rp_set_referral($1,$2)", [c.driver, code]),
      /antes de tu primer pago/,
    );
  } finally {
    await db.exec("update rp_settings set value='true' where key='free_access'");
  }
});
test("benefit uses earn points up to two a day and a finished challenge pays once", async () => {
  const f = await fixture();
  const open = (
    await db.query(
      "insert into rp_benefits(business_id,title,description,discount_label,terms) values($1,'Sin límite','Solo pruebas','Ahorra','Solo pruebas') returning id",
      [f.shop],
    )
  ).rows[0].id;
  const today = "(now() at time zone 'America/Panama')::date";
  const challenge = (
    await db.query(
      "insert into rp_challenges(title,kind,target,points,starts_on,ends_on) values('Usa 2 beneficios','uses',2,50," +
        today +
        "," +
        today +
        ") returning id",
    )
  ).rows[0].id;
  for (let i = 0; i < 4; i++) await redeem(f, (await issue({ ...f, benefit: open })).token);
  assert.equal(await points(f.driver, "benefit"), 10);
  assert.equal(await points(f.driver, "challenge"), 50);
  const summary = (await db.query("select rp_rewards_summary($1) s", [f.driver])).rows[0].s;
  assert.equal(summary.balance, 60);
  assert.equal(summary.month_points, 60);
  const shown = summary.challenges.find((c) => c.id === challenge);
  assert.deepEqual([shown.progress, shown.done], [2, true]);
  await assert.rejects(
    db.query(
      "insert into rp_challenges(title,kind,target,points,starts_on,ends_on) values('Malo','category',1,50,current_date,current_date)",
    ),
    /check/,
  );
  await db.query("update rp_challenges set is_active=false where id=$1", [challenge]);
});
test("points buy free days, never more than the balance and not while access is free", async () => {
  const f = await fixture();
  await db.query(
    "insert into rp_points(driver_id,points,reason,source) values($1,530,'renewal','test:seed')",
    [f.driver],
  );
  await assert.rejects(db.query("select rp_redeem_points($1,7)", [f.driver]), /acceso gratuito/);
  await db.exec("update rp_settings set value='false' where key='free_access'");
  try {
    await assert.rejects(db.query("select rp_redeem_points($1,5)", [f.driver]), /7 o 30/);
    await assert.rejects(db.query("select rp_redeem_points($1,30)", [f.driver]), /Te faltan 1470 puntos/);
    const until = (await db.query("select rp_redeem_points($1,7) u", [f.driver])).rows[0].u;
    const days = (new Date(until) - Date.now()) / 86400000;
    assert.ok(days > 6.9 && days < 7.1, String(days));
    assert.equal(await points(f.driver), 30);
    await assert.rejects(db.query("select rp_redeem_points($1,7)", [f.driver]), /Te faltan 470/);
  } finally {
    await db.exec("update rp_settings set value='true' where key='free_access'");
  }
});
test("the driver of the month has the most activity points and is picked once", async () => {
  const a = await fixture(),
    b = await fixture();
  const add = (driver, n, reason, source) =>
    db.query(
      "insert into rp_points(driver_id,points,reason,source,created_at) values($1,$2,$3,$4,'2020-01-15 12:00-05')",
      [driver, n, reason, source],
    );
  await add(a.driver, 50, "benefit", "test:a");
  await add(b.driver, 600, "renewal", "test:b1");
  await add(b.driver, 20, "benefit", "test:b2");
  const pick = async (month) =>
    (await db.query("select rp_pick_monthly_winner($1) w", [month])).rows[0].w;
  assert.deepEqual(await pick("2020-01-01"), { driver_id: a.driver, points: 50, new: true });
  assert.deepEqual(await pick("2020-01-01"), { driver_id: a.driver, points: 50, new: false });
  assert.equal(
    (
      await db.query(
        "select count(*)::int n from rp_access_grants where driver_id=$1 and kind='reward'",
        [a.driver],
      )
    ).rows[0].n,
    1,
  );
  assert.equal(await pick("2020-02-01"), null);
  await assert.rejects(pick("2020-01-02"), /Mes inválido/);
  await assert.rejects(pick("2999-01-01"), /aún no termina/);
});
test("rewards functions and tables are not reachable by anon or authenticated", async () => {
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    await assert.rejects(db.query("select rp_redeem_points($1,7)", [randomUUID()]), /permission denied/);
    await assert.rejects(db.query("select * from rp_points"), /permission denied/);
    await db.exec("reset role");
  }
});
test("the monthly summary goes once a month to drivers without access who didn't opt out", async () => {
  const f = await fixture();
  const recipients = async () =>
    (await db.query("select driver_id from rp_summary_recipients('2020-01-01',500)")).rows.map(
      (r) => r.driver_id,
    );
  // While access is free nobody lacks access.
  assert.ok(!(await recipients()).includes(f.driver));
  await db.exec("update rp_settings set value='false' where key='free_access'");
  try {
    assert.ok((await recipients()).includes(f.driver));
    await db.query("insert into rp_summary_emails(driver_id,month) values($1,'2020-01-01')", [f.driver]);
    assert.ok(!(await recipients()).includes(f.driver));
    const g = await fixture();
    await db.query("update rp_profiles set summary_email=false where id=$1", [g.driver]);
    assert.ok(!(await recipients()).includes(g.driver));
    const h = await fixture();
    await pay(h.driver);
    assert.ok(!(await recipients()).includes(h.driver));
    assert.ok(!(await recipients()).includes(f.owner));
  } finally {
    await db.exec("update rp_settings set value='true' where key='free_access'");
  }
  const stats = (await db.query("select rp_monthly_stats('2020-01-01') s")).rows[0].s;
  assert.deepEqual([stats.uses, stats.drivers, Number(stats.saved), stats.top], [0, 0, 0, []]);
  assert.ok(stats.benefits > 0 && stats.businesses > 0);
});
test("the counter can note a purchase amount for 30 minutes, and Actividad counts new and returning drivers", async () => {
  const f = await fixture(),
    other = await fixture();
  const note = (actor, shop, v, token, amount) =>
    db.query("select rp_set_purchase_amount($1,$2,$3,$4,$5) as value", [actor, shop, v, token, amount]);
  const stats = async () =>
    (
      await db.query(
        "select rp_business_stats($1,$2,now()-interval '7 days',now()+interval '1 second') as value",
        [f.owner, f.shop],
      )
    ).rows[0].value;
  const first = await issue(f);
  await redeem(f, first.token);
  assert.equal((await note(f.owner, null, null, first.token, 25.499)).rows[0].value.purchase_amount, 25.5);
  await assert.rejects(note(other.owner, null, null, first.token, 10), /No tienes acceso/);
  await assert.rejects(note(f.owner, null, null, first.token, 0), /mayor que cero/);
  await assert.rejects(note(f.owner, null, null, (await issue(other)).token, 10), /No encontramos/);
  // A PIN device of the same business can correct it; another PIN can't.
  await db.query("select rp_set_business_pin($1,$2)", [f.shop, "c".repeat(64)]);
  await db.query("select rp_set_business_pin($1,$2)", [other.shop, "d".repeat(64)]);
  const v = (await db.query("select pin_version from rp_businesses where id=$1", [f.shop])).rows[0].pin_version;
  const ov = (await db.query("select pin_version from rp_businesses where id=$1", [other.shop])).rows[0].pin_version;
  await note(null, f.shop, v, first.token, 30);
  await assert.rejects(note(null, f.shop, v + 1, first.token, 30), /PIN ya no es válido/);
  await assert.rejects(note(null, other.shop, ov, first.token, 30), /PIN ya no es válido/);
  let s = await stats();
  assert.equal(s.new_drivers, 1);
  assert.equal(s.returning_drivers, 0);
  assert.equal(Number(s.sales), 30);
  assert.equal(s.sales_uses, 1);
  // A second visit: the driver came back.
  await redeem(f, (await issue(f)).token);
  s = await stats();
  assert.equal(s.uses, 2);
  assert.equal(s.drivers, 1);
  assert.equal(s.new_drivers, 1);
  assert.equal(s.returning_drivers, 1);
  // The first visit was long ago: no longer new, still returning; too late to note.
  await db.query("update rp_redemptions set redeemed_at=now()-interval '8 days' where qr_token_id=(select id from rp_qr_tokens where token=$1)", [first.token]);
  s = await stats();
  assert.equal(s.uses, 1);
  assert.equal(s.new_drivers, 0);
  assert.equal(s.returning_drivers, 1);
  assert.equal(s.sales_uses, 0);
  await assert.rejects(note(f.owner, null, null, first.token, 12), /Ya no se puede/);
});
test("admin alerts flag busy days, two businesses minutes apart and the same verification file", async () => {
  const f = await fixture(),
    other = await fixture(),
    g = await fixture();
  const alerts = async () => (await db.query("select rp_admin_alerts(30) as a")).rows[0].a;
  await redeem(f, (await issue(f)).token);
  let a = await alerts();
  assert.ok(!a.quick_hops.some((h) => h.driver_id === f.driver));
  // The same driver at another business a moment later.
  const there = (await db.query("select rp_issue_token($1,$2) as value", [f.driver, other.benefit])).rows[0].value;
  await db.query("select rp_redeem_token($1,$2)", [other.owner, there.token]);
  a = await alerts();
  const hop = a.quick_hops.find((h) => h.driver_id === f.driver);
  assert.equal(hop.from_business, "Aliado de prueba");
  assert.equal(hop.minutes, 0);
  // Five uses the same day.
  await db.query("update rp_benefits set monthly_limit=null where id=$1", [f.benefit]);
  assert.ok(!a.busy_days.some((d) => d.driver_id === f.driver));
  for (let i = 0; i < 3; i++) await redeem(f, (await issue(f)).token);
  a = await alerts();
  const busy = a.busy_days.find((d) => d.driver_id === f.driver);
  assert.equal(busy.uses, 5);
  assert.equal(busy.businesses, 2);
  // One file, two drivers (older rows without a hash never match).
  const hash = "e".repeat(64);
  await db.query("insert into rp_verifications(driver_id,photo_path,photo_sha256,status) values($1,'a.jpg',$2,'approved')", [g.driver, hash]);
  await db.query("insert into rp_verifications(driver_id,photo_path,status) values($1,'b.jpg','rejected')", [other.driver]);
  assert.ok(!(await alerts()).shared_photos.some((s) => s.hash === hash));
  await db.query("insert into rp_verifications(driver_id,photo_path,photo_sha256) values($1,'c.jpg',$2)", [other.driver, hash]);
  const shared = (await alerts()).shared_photos.find((s) => s.hash === hash);
  assert.equal(shared.drivers, 2);
  assert.deepEqual(shared.people.map((p) => p.id).sort(), [g.driver, other.driver].sort());
  await assert.rejects(
    db.query("insert into rp_verifications(driver_id,photo_path,photo_sha256,status) values($1,'d.jpg','nothex','approved')", [f.driver]),
    /photo_sha256_check/,
  );
});
test("the invoicing summary lists one Panama month of paid orders with name and email", async () => {
  const f = await fixture();
  const id = "inv" + randomUUID().replaceAll("-", "").slice(0, 12);
  await db.query(
    "insert into rp_payment_orders(id,driver_id,domain,status,paid_at,transaction_id) values($1,$2,'https://rideperks.app','paid','2026-12-01T03:00:00Z','T1')",
    [id, f.driver],
  );
  // 1 Dec 03:00 UTC is still 30 November in Panama.
  const nov = (await db.query("select rp_admin_paid_orders('2026-11-01') as v")).rows[0].v;
  const row = nov.find((o) => o.id === id);
  assert.equal(row.full_name, "Conductor de prueba");
  assert.equal(row.email, f.driver + "@prueba.test");
  assert.equal(row.amount_cents, 1500);
  const dec = (await db.query("select rp_admin_paid_orders('2026-12-01') as v")).rows[0].v;
  assert.ok(!dec.some((o) => o.id === id));
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    await assert.rejects(db.query("select rp_admin_paid_orders('2026-11-01')"), /permission denied/);
    await assert.rejects(db.query("select rp_admin_alerts(30)"), /permission denied/);
    await assert.rejects(db.query("select rp_set_purchase_amount(null,null,null,$1,1)", [randomUUID()]), /permission denied/);
    await db.exec("reset role");
  }
});
test("test businesses stay out of the monthly summary numbers", async () => {
  const f = await fixture();
  const month = "2020-02-01";
  const stats = async () => (await db.query("select rp_monthly_stats($1) s", [month])).rows[0].s;
  await redeem(f, (await issue(f)).token);
  await db.query("update rp_redemptions set redeemed_at='2020-02-10T15:00:00Z' where driver_id=$1", [f.driver]);
  const before = await stats();
  assert.equal(before.uses, 1);
  await db.query("update rp_businesses set is_test=true where id=$1", [f.shop]);
  const after = await stats();
  assert.deepEqual([after.uses, Number(after.saved)], [0, 0]);
  assert.equal(after.benefits, before.benefits - 1);
  assert.equal(after.businesses, before.businesses - 1);
  assert.equal(
    (await db.query("select is_tester from rp_profiles where id=$1", [f.driver])).rows[0].is_tester,
    false,
  );
});
test("each new notification is handed out for push once; older ones are skipped", async () => {
  const f = await fixture();
  // Rows from before the migration were marked as sent when it ran.
  assert.equal(
    (await db.query("select count(*)::int n from rp_notifications where pushed_at is null and created_at < now() - interval '1 day'")).rows[0].n,
    0,
  );
  await db.query("select rp_claim_push(2000)");
  await db.query("select rp_notify($1,'verification','Tu cuenta está verificada','Ya puedes usar los beneficios.','/driver/membership')", [f.driver]);
  await db.query("select rp_notify($1,'verification','Vieja','Hace dos horas.',null)", [f.driver]);
  await db.query("update rp_notifications set created_at=now()-interval '2 hours' where user_id=$1 and title='Vieja'", [f.driver]);
  const first = (await db.query("select * from rp_claim_push(500)")).rows;
  assert.deepEqual(first.map((r) => [r.user_id, r.title, r.href]), [
    [f.driver, "Tu cuenta está verificada", "/driver/membership"],
  ]);
  assert.equal((await db.query("select * from rp_claim_push(500)")).rows.length, 0);
  assert.equal(
    (await db.query("select count(*)::int n from rp_notifications where user_id=$1 and pushed_at is null", [f.driver])).rows[0].n,
    0,
  );
});

test("push tokens accept only Expo tokens and are closed to browser roles", async () => {
  const f = await fixture();
  await db.query(
    "insert into rp_push_tokens(token,user_id,app,platform) values('ExponentPushToken[abcDEF123_-xyz]',$1,'driver','ios')",
    [f.driver],
  );
  await assert.rejects(
    db.query("insert into rp_push_tokens(token,user_id,app,platform) values('not-a-token',$1,'driver','ios')", [f.driver]),
  );
  await assert.rejects(
    db.query("insert into rp_push_tokens(token,user_id,app,platform) values('ExpoPushToken[abcdefghij]',$1,'admin','ios')", [f.driver]),
  );
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    try {
      await assert.rejects(db.query("select * from rp_push_tokens"));
      await assert.rejects(db.query("select * from rp_claim_push(1)"));
    } finally {
      await db.exec("reset role");
    }
  }
});

test("a benefit goes to approval only with the compliance checkbox; drafts don't need it", async () => {
  const f = await fixture();
  const payload = JSON.stringify({ title: "Oferta", description: "Descripción", discount_label: "10%", terms: "Condiciones", category: "comida" });
  await assert.rejects(
    db.query("insert into rp_benefit_revisions(business_id,payload,created_by,status) values($1,$2,$3,'pending')", [f.shop, payload, f.owner]),
    /Normas de cumplimiento/,
  );
  const draft = (
    await db.query("insert into rp_benefit_revisions(business_id,payload,created_by,status) values($1,$2,$3,'draft') returning id", [f.shop, payload, f.owner])
  ).rows[0].id;
  await assert.rejects(
    db.query("update rp_benefit_revisions set status='pending' where id=$1", [draft]),
    /Normas de cumplimiento/,
  );
  await db.query(
    "update rp_benefit_revisions set status='pending',compliance_version='1.0',compliance_accepted_at=now() where id=$1",
    [draft],
  );
  assert.equal((await db.query("select status from rp_benefit_revisions where id=$1", [draft])).rows[0].status, "pending");
});

test("a profile keeps the legal versions it accepted, and drivers can ask for a business", async () => {
  const f = await fixture();
  await db.query(
    "update rp_profiles set terms_version='2026-12-03',privacy_version='2026-12-04',legal_accepted_at=now() where id=$1",
    [f.driver],
  );
  const row = (await db.query("select terms_version,privacy_version from rp_profiles where id=$1", [f.driver])).rows[0];
  assert.deepEqual(row, { terms_version: "2026-12-03", privacy_version: "2026-12-04" });
  await db.query(
    "insert into rp_support_requests(driver_id,topic,message) values($1,'suggest','Comercio: Panadería de prueba')",
    [f.driver],
  );
  await assert.rejects(
    db.query("insert into rp_support_requests(driver_id,topic,message) values($1,'otro','Mensaje de prueba largo')", [f.driver]),
    /check/,
  );
});

async function businessStats() {
  return (await db.query("select rp_admin_business_stats(6) as s")).rows[0].s;
}
// Panama month `back` months ago plus `days`, as a timestamptz.
const panama = (back, days) =>
  `((date_trunc('month',now() at time zone 'America/Panama')-interval '${back} months'+interval '${days} days') at time zone 'America/Panama')`;
test("business stats count revenue, first payments, renewals, expenses, savings and sales by Panama month", async () => {
  const before = await businessStats();
  const admin = await adminActor();
  const renews = await user({ full_name: "Renueva" }),
    leaves = await user({ full_name: "No renueva" });
  for (const [id, driver] of [["statsA1", renews], ["statsB1", leaves]])
    await db.query(
      `insert into rp_payment_orders(id,driver_id,domain,status,paid_at,period_start,period_end) values($1,$2,'https://rideperks.app','paid',${panama(3, 2)},${panama(3, 2)},${panama(3, 2)}+interval '1 month')`,
      [id, driver],
    );
  // The renewal, an annual plan paid the day after the first month ended.
  await db.query(
    `insert into rp_payment_orders(id,driver_id,domain,status,plan,amount_cents,paid_at,period_start,period_end) values('statsA2',$1,'https://rideperks.app','paid','annual',15000,${panama(3, 2)}+interval '1 month 1 day',${panama(3, 2)}+interval '1 month 1 day',${panama(3, 2)}+interval '13 months 1 day')`,
    [renews],
  );
  const spent = (await db.query(`select (${panama(3, 5)} at time zone 'America/Panama')::date as d`)).rows[0].d;
  await db.query("select rp_add_expense($1,$2,5000,'marketing','Anuncios en Instagram')", [admin, spent]);
  const legal = (
    await db.query("select rp_add_expense($1,$2,2000,'legal','Notaría') as id", [admin, spent])
  ).rows[0].id;
  const f = await fixture();
  const used = await redeem(f, (await issue(f)).token);
  await db.query("update rp_redemptions set purchase_amount=12.50 where qr_token_id=(select id from rp_qr_tokens where token=$1)", [
    (await db.query("select token from rp_qr_tokens where driver_id=$1 order by created_at desc limit 1", [f.driver])).rows[0].token,
  ]);
  assert.equal(used.savings_amount, 2);
  const hidden = await fixture();
  await db.query("update rp_businesses set is_test=true where id=$1", [hidden.shop]);
  await redeem(hidden, (await issue(hidden)).token);

  const after = await businessStats();
  const delta = (i, key) => Number(after.months[i][key]) - Number(before.months[i][key]);
  assert.equal(after.months.length, 6);
  assert.equal(delta(3, "revenue_cents"), 3000);
  assert.equal(delta(3, "payments"), 2);
  assert.equal(delta(3, "new_paying"), 2);
  assert.equal(delta(3, "expenses_cents"), 7000);
  assert.equal(delta(3, "marketing_cents"), 5000);
  assert.equal(delta(2, "revenue_cents"), 15000);
  assert.equal(delta(2, "new_paying"), 0);
  assert.equal(delta(2, "due_monthly"), 2);
  assert.equal(delta(2, "renewed_monthly"), 1);
  assert.equal(delta(2, "due_annual"), 0);
  assert.equal(delta(0, "uses"), 1);
  assert.equal(delta(0, "savings"), 2);
  assert.equal(delta(0, "sales"), 12.5);
  assert.equal(delta(0, "sales_uses"), 1);
  assert.equal(Number(after.savings_total) - Number(before.savings_total), 2);

  await db.query("select rp_delete_expense($1,$2)", [admin, legal]);
  assert.equal(Number((await businessStats()).months[3].expenses_cents) - Number(before.months[3].expenses_cents), 5000);
  await assert.rejects(db.query("select rp_delete_expense($1,$2)", [admin, legal]), /ya no existe/);
  const audit = (
    await db.query("select action from rp_admin_audit where actor_id=$1 order by created_at,action", [admin])
  ).rows.map((r) => r.action);
  assert.deepEqual(audit.filter((a) => a.startsWith("expense.")).sort(), ["expense.add", "expense.add", "expense.delete"]);
});
test("renewals follow free time added after a payment, and lifetime access never comes due", async () => {
  const before = await businessStats();
  const extended = await user({ full_name: "Mes gratis" }),
    inside = await user({ full_name: "Sigue gratis" }),
    forever = await user({ full_name: "De por vida" });
  const pay = (id, driver, at) =>
    db.query(
      `insert into rp_payment_orders(id,driver_id,domain,status,paid_at,period_start,period_end) values($1,$2,'https://rideperks.app','paid',${at},${at},${at}+interval '1 month')`,
      [id, driver],
    );
  const freeTime = (driver, from, to) =>
    db.query(
      `insert into rp_access_grants(driver_id,kind,starts_at,ends_at,reason) values($1,'reward',${from},${to},'Prueba de renovación')`,
      [driver],
    );
  // A free month after the first one; the next payment comes 3 days after
  // the free month ends, so it renewed, counted in the month the free time ended.
  await pay("renewG1", extended, panama(4, 2));
  await freeTime(extended, panama(4, 10), `${panama(4, 2)}+interval '2 months'`);
  await pay("renewG2", extended, `${panama(4, 2)}+interval '2 months 3 days'`);
  // Paid two months ago, free time still running: not due yet.
  await pay("renewI1", inside, panama(2, 2));
  await freeTime(inside, panama(2, 10), "now()+interval '20 days'");
  // Lifetime access: never due.
  await pay("renewL1", forever, panama(3, 2));
  await db.query(
    `insert into rp_access_grants(driver_id,kind,starts_at,lifetime,reason,created_by) values($1,'lifetime',${panama(3, 10)},true,'Prueba de renovación',$2)`,
    [forever, await adminActor()],
  );

  const after = await businessStats();
  const delta = (i, key) => Number(after.months[i][key]) - Number(before.months[i][key]);
  assert.equal(delta(3, "due_monthly"), 0);
  assert.equal(delta(2, "due_monthly"), 1);
  assert.equal(delta(2, "renewed_monthly"), 1);
  // Only the second paid month of the first driver, never renewed.
  assert.equal(delta(1, "due_monthly"), 1);
  assert.equal(delta(1, "renewed_monthly"), 0);
  assert.equal(delta(0, "due_monthly"), 0);
});
test("only a named admin records expenses, never with a future date or a bad category", async () => {
  const admin = await adminActor();
  const stranger = await user({ full_name: "Sin permiso" });
  await assert.rejects(
    db.query("select rp_add_expense($1,current_date-1,1000,'marketing','Volantes')", [stranger]),
    /administrador/,
  );
  await assert.rejects(
    db.query("select rp_add_expense($1,current_date+40,1000,'marketing','Volantes')", [admin]),
    /futura/,
  );
  await assert.rejects(
    db.query("select rp_add_expense($1,current_date-1,1000,'comida','Almuerzo')", [admin]),
    /check/,
  );
  await assert.rejects(
    db.query("select rp_add_expense($1,current_date-1,0,'marketing','Volantes')", [admin]),
    /check/,
  );
});
test("expenses and business stats are closed to browser roles", async () => {
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    await assert.rejects(db.query("select * from rp_expenses"), /permission denied/);
    await assert.rejects(db.query("select rp_admin_business_stats(6)"), /permission denied/);
    await assert.rejects(
      db.query("select rp_add_expense($1,current_date,100,'otros','Prueba')", [randomUUID()]),
      /permission denied/,
    );
    await assert.rejects(db.query("select rp_delete_expense($1,$2)", [randomUUID(), randomUUID()]), /permission denied/);
    await db.exec("reset role");
  }
});
test("an unused business or benefit is deleted for real, with its unused codes and proposals", async () => {
  const f = await fixture();
  await issue(f); // a code that was never redeemed doesn't count as a use
  await db.query(
    "insert into rp_benefit_revisions(business_id,benefit_id,payload,created_by) values($1,$2,'{\"title\":\"x\"}',$3)",
    [f.shop, f.benefit, f.owner],
  );
  const extra = (
    await db.query(
      "insert into rp_benefits(business_id,title,description,discount_label,terms) values($1,'Otro','','10%','') returning id",
      [f.shop],
    )
  ).rows[0].id;
  assert.equal(
    (await db.query("select rp_admin_remove_benefit($1) as r", [extra])).rows[0].r,
    "deleted",
  );
  assert.equal(
    (await db.query("select rp_admin_remove_business($1) as r", [f.shop])).rows[0].r,
    "deleted",
  );
  for (const [table, column, id] of [
    ["rp_businesses", "id", f.shop],
    ["rp_benefits", "business_id", f.shop],
    ["rp_benefit_revisions", "business_id", f.shop],
    ["rp_business_members", "business_id", f.shop],
    ["rp_qr_tokens", "benefit_id", f.benefit],
  ])
    assert.equal(
      Number((await db.query(`select count(*) as n from ${table} where ${column}=$1`, [id])).rows[0].n),
      0,
      table,
    );
  // The owner account is free to run another business.
  const again = await db.query("select rp_save_business(null,$1) as id", [
    JSON.stringify({ name: "Nuevo", description: "", address: "", category: "otros", owner_user_id: f.owner }),
  ]);
  assert.ok(again.rows[0].id);
  await assert.rejects(db.query("select rp_admin_remove_business($1)", [f.shop]), /ya no existe/);
});
test("a used business is archived with its benefits, keeps history and can be restored paused", async () => {
  const f = await fixture();
  const spare = (
    await db.query(
      "insert into rp_benefits(business_id,title,description,discount_label,terms) values($1,'Sin usar','','10%','') returning id",
      [f.shop],
    )
  ).rows[0].id;
  await redeem(f, (await issue(f)).token);
  await db.query("select rp_set_business_pin($1,$2)", [f.shop, randomUUID().replace(/-/g, "").repeat(2)]);
  assert.equal(
    (await db.query("select rp_admin_remove_business($1) as r", [f.shop])).rows[0].r,
    "archived",
  );
  const shop = (await db.query("select * from rp_businesses where id=$1", [f.shop])).rows[0];
  assert.ok(shop.archived_at);
  assert.equal(shop.is_active, false);
  assert.equal(shop.owner_user_id, null);
  assert.equal(shop.pin_hash, null);
  const benefits = (
    await db.query("select archived_at,is_active,admin_paused from rp_benefits where business_id=$1", [f.shop])
  ).rows;
  assert.equal(benefits.length, 2);
  assert.ok(benefits.every((b) => b.archived_at && !b.is_active && b.admin_paused));
  assert.equal(
    Number((await db.query("select count(*) as n from rp_redemptions where business_id=$1", [f.shop])).rows[0].n),
    1,
  );
  // Nobody can use it anymore: no code, no merchant access.
  await db.query("update rp_profiles set status='verified' where id=$1", [f.driver]);
  await assert.rejects(issue({ ...f, benefit: spare }), /no está disponible|vigente/);
  assert.equal(
    (await db.query("select rp_business_role($1,$2) as r", [f.owner, f.shop])).rows[0].r,
    null,
  );
  // A benefit of an archived business can't come back on its own.
  await assert.rejects(db.query("select rp_admin_restore_benefit($1)", [spare]), /comercio/);
  await db.query("select rp_admin_restore_business($1)", [f.shop]);
  const back = (await db.query("select archived_at,is_active from rp_businesses where id=$1", [f.shop])).rows[0];
  assert.equal(back.archived_at, null);
  assert.equal(back.is_active, false);
  assert.equal(
    Number(
      (await db.query("select count(*) as n from rp_benefits where business_id=$1 and archived_at is null", [f.shop]))
        .rows[0].n,
    ),
    2,
  );
  const audit = (
    await db.query("select action from rp_admin_audit where subject_id=$1 order by created_at", [f.shop])
  ).rows.map((r) => r.action);
  assert.ok(audit.includes("business.archive") && audit.includes("business.restore"));
});
test("a used benefit is archived alone and restored paused", async () => {
  const f = await fixture();
  await redeem(f, (await issue(f)).token);
  assert.equal(
    (await db.query("select rp_admin_remove_benefit($1) as r", [f.benefit])).rows[0].r,
    "archived",
  );
  const shop = (await db.query("select is_active,archived_at from rp_businesses where id=$1", [f.shop])).rows[0];
  assert.equal(shop.is_active, true);
  assert.equal(shop.archived_at, null);
  await db.query("select rp_admin_restore_benefit($1)", [f.benefit]);
  const b = (await db.query("select archived_at,is_active from rp_benefits where id=$1", [f.benefit])).rows[0];
  assert.equal(b.archived_at, null);
  assert.equal(b.is_active, false);
  await assert.rejects(db.query("select rp_admin_restore_benefit($1)", [f.benefit]), /no está archivado/);
});
test("removing and restoring is closed to browser roles", async () => {
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    for (const fn of [
      "rp_admin_remove_benefit",
      "rp_admin_remove_business",
      "rp_admin_restore_benefit",
      "rp_admin_restore_business",
    ])
      await assert.rejects(db.query(`select ${fn}($1)`, [randomUUID()]), /permission denied/);
    await db.exec("reset role");
  }
});
async function request(f, action) {
  return (
    await db.query(
      "insert into rp_benefit_requests(business_id,benefit_id,benefit_title,action,created_by) values($1,$2,'Beneficio de prueba',$3,$4) returning id",
      [f.shop, f.benefit, action, f.owner],
    )
  ).rows[0].id;
}
test("a merchant's pause, reactivation and removal wait for an admin, who is the one applying them", async () => {
  const f = await fixture();
  const admin = await adminActor();
  const pause = await request(f, "pause");
  // One open request per benefit.
  await assert.rejects(request(f, "remove"), /duplicate|unique/);
  // Asking changes nothing: the benefit stays published.
  assert.equal((await db.query("select is_active from rp_benefits where id=$1", [f.benefit])).rows[0].is_active, true);
  await assert.rejects(
    db.query("select rp_review_benefit_request($1,$2,false,'')", [admin, pause]),
    /Explica/,
  );
  await assert.rejects(
    db.query("select rp_review_benefit_request($1,$2,true,'')", [f.owner, pause]),
    /administrador/,
  );
  assert.equal(
    (await db.query("select rp_review_benefit_request($1,$2,true,'') as r", [admin, pause])).rows[0].r,
    "approved",
  );
  assert.equal((await db.query("select is_active from rp_benefits where id=$1", [f.benefit])).rows[0].is_active, false);
  await assert.rejects(
    db.query("select rp_review_benefit_request($1,$2,true,'')", [admin, pause]),
    /ya no está pendiente/,
  );
  // A rejected reactivation leaves it paused and tells the owner why.
  const resume = await request(f, "resume");
  assert.equal(
    (await db.query("select rp_review_benefit_request($1,$2,false,'Primero actualiza las fechas') as r", [admin, resume]))
      .rows[0].r,
    "rejected",
  );
  assert.equal((await db.query("select is_active from rp_benefits where id=$1", [f.benefit])).rows[0].is_active, false);
  const note = (
    await db.query("select title,body from rp_notifications where user_id=$1 order by created_at desc limit 1", [f.owner])
  ).rows[0];
  assert.match(note.title, /no aprobada/);
  assert.equal(note.body, "Primero actualiza las fechas");
  // RidePerks' own pause can't be lifted through a merchant's request.
  await db.query("update rp_benefits set admin_paused=true where id=$1", [f.benefit]);
  const blocked = await request(f, "resume");
  await assert.rejects(
    db.query("select rp_review_benefit_request($1,$2,true,'')", [admin, blocked]),
    /RidePerks pausó/,
  );
  await db.query("update rp_benefits set admin_paused=false where id=$1", [f.benefit]);
  await db.query("select rp_review_benefit_request($1,$2,true,'')", [admin, blocked]);
  assert.equal((await db.query("select is_active from rp_benefits where id=$1", [f.benefit])).rows[0].is_active, true);
  // Removing a never-used benefit deletes it; the request stays as history.
  const remove = await request(f, "remove");
  await db.query("select rp_review_benefit_request($1,$2,true,'')", [admin, remove]);
  assert.equal(Number((await db.query("select count(*) as n from rp_benefits where id=$1", [f.benefit])).rows[0].n), 0);
  const kept = (await db.query("select status,benefit_id,benefit_title from rp_benefit_requests where id=$1", [remove])).rows[0];
  assert.deepEqual(kept, { status: "approved", benefit_id: null, benefit_title: "Beneficio de prueba" });
});
test("removing a used benefit by request archives it, and a request for a removed benefit is cancelled", async () => {
  const f = await fixture();
  const admin = await adminActor();
  await redeem(f, (await issue(f)).token);
  const remove = await request(f, "remove");
  await db.query("select rp_review_benefit_request($1,$2,true,'')", [admin, remove]);
  const b = (await db.query("select archived_at,is_active from rp_benefits where id=$1", [f.benefit])).rows[0];
  assert.ok(b.archived_at);
  assert.equal(b.is_active, false);
  // Restored by an admin, then removed again while a pause was pending.
  await db.query("select rp_admin_restore_benefit($1)", [f.benefit]);
  const pause = await request(f, "pause");
  await db.query("select rp_admin_remove_benefit($1)", [f.benefit]);
  assert.equal(
    (await db.query("select rp_review_benefit_request($1,$2,true,'') as r", [admin, pause])).rows[0].r,
    "cancelled",
  );
  // Deleting the business takes its requests with it.
  const g = await fixture();
  await request(g, "pause");
  assert.equal((await db.query("select rp_admin_remove_business($1) as r", [g.shop])).rows[0].r, "deleted");
});
test("benefit requests are closed to browser roles", async () => {
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    await assert.rejects(db.query("select * from rp_benefit_requests"), /permission denied/);
    await assert.rejects(
      db.query("select rp_review_benefit_request($1,$2,true,'')", [randomUUID(), randomUUID()]),
      /permission denied/,
    );
    await db.exec("reset role");
  }
});

test("closed accounts lose what their login kept from sign-up; open ones keep it", async () => {
  const gone = await user({ full_name: "Ana Real", phone: "+507 6000-0000" });
  const stays = await user({ full_name: "Beto", phone: "+507 6000-0001" });
  await db.query("select rp_close_profile($1,$2)", [gone, "Cierre de prueba."]);
  await db.exec(migrations[migrationFiles.indexOf("202612120002_closed_login_metadata.sql")]);
  const meta = async (id) =>
    (await db.query("select raw_user_meta_data as m from auth.users where id=$1", [id])).rows[0].m;
  assert.deepEqual(await meta(gone), {});
  assert.equal((await meta(stays)).full_name, "Beto");
});

// December 21, 2026 review (202612210001_audit_hardening.sql).
test("two drivers can't invite each other", async () => {
  const a = await fixture(),
    b = await fixture();
  const code = async (id) => (await db.query("select rp_referral_code($1) c", [id])).rows[0].c;
  await db.query("select rp_set_referral($1,$2)", [b.driver, await code(a.driver)]);
  await assert.rejects(
    db.query("select rp_set_referral($1,$2)", [a.driver, await code(b.driver)]),
    /Tú invitaste a ese conductor/,
  );
  // Someone else's code still works for the one who invited.
  const c = await fixture();
  await db.query("select rp_set_referral($1,$2)", [a.driver, await code(c.driver)]);
});

test("demo drivers get no monthly summary, can't be driver of the month and don't count in the metrics", async () => {
  const f = await fixture(),
    real = await fixture();
  await db.query("update rp_profiles set is_tester=true where id=$1", [f.driver]);
  await db.exec("update rp_settings set value='false' where key='free_access'");
  try {
    const ids = (await db.query("select driver_id from rp_summary_recipients('2020-03-01',500)")).rows.map(
      (r) => r.driver_id,
    );
    assert.ok(!ids.includes(f.driver));
    assert.ok(ids.includes(real.driver));
  } finally {
    await db.exec("update rp_settings set value='true' where key='free_access'");
  }
  const add = (driver, n) =>
    db.query(
      "insert into rp_points(driver_id,points,reason,source,created_at) values($1,$2,'benefit',$3,'2020-03-15 12:00-05')",
      [driver, n, "audit:" + driver],
    );
  await add(f.driver, 900);
  await add(real.driver, 5);
  const w = (await db.query("select rp_pick_monthly_winner('2020-03-01') w")).rows[0].w;
  assert.equal(w.driver_id, real.driver);

  const metrics = async () => (await db.query("select rp_admin_metrics() m")).rows[0].m;
  const before = await metrics();
  await db.query("update rp_profiles set is_tester=false where id=$1", [f.driver]);
  assert.equal((await metrics()).drivers, before.drivers + 1);
  await db.query("update rp_businesses set is_test=true where id=$1", [f.shop]);
  const hidden = await metrics();
  assert.equal(hidden.businesses, before.businesses - 1);
  assert.equal(hidden.uses_daily.length, 30);
});

test("codes nobody used stop being pending after the daily job, and it still counts only orders", async () => {
  const f = await fixture();
  const t = (await db.query("select rp_issue_token($1,$2) t", [f.driver, f.benefit])).rows[0].t;
  const status = async () =>
    (await db.query("select status from rp_qr_tokens where token=$1", [t.token])).rows[0].status;
  await db.exec("select rp_expire_stale_orders()");
  assert.equal(await status(), "pending");
  await db.query("update rp_qr_tokens set expires_at=now()-interval '2 hours' where token=$1", [t.token]);
  assert.equal((await db.query("select rp_expire_stale_orders() n")).rows[0].n, 0);
  assert.equal(await status(), "expired");
});

test("a notice can't link to another site", async () => {
  const f = await fixture();
  const notify = (href) =>
    db.query("insert into rp_notifications(user_id,kind,title,body,href) values($1,'announcement','Hola','Texto',$2)", [
      f.driver,
      href,
    ]);
  for (const bad of ["//otro.com", "https://otro.com", "/\\otro.com"]) await assert.rejects(notify(bad), /href_check/);
  for (const good of ["/", "/driver/benefits?q=a%20b", "/driver/membership?pagar=1&plan=annual"]) await notify(good);
});

test("no function of ours can be called by the browser's roles", async () => {
  const open = await db.query(
    "select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'rp\\_%' and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute'))",
  );
  assert.deepEqual(open.rows.map((r) => r.proname), []);
});

test("a business can have several owners with the same rights, and never loses them by accident", async () => {
  const f = await fixture(),
    partner = await user({ full_name: "Socia" }),
    third = await user({ full_name: "Tercero" }),
    staff = await user({ full_name: "Empleado" });
  for (const id of [partner, third, staff])
    await db.query("update rp_profiles set role='business' where id=$1", [id]);
  const set = (id, on, shop = f.shop) =>
    db.query("select rp_set_business_owner($1,$2,$3)", [shop, id, on]);
  const role = async (id, shop = f.shop) =>
    (await db.query("select rp_business_role($1,$2) as value", [id, shop])).rows[0].value;
  const main = async () =>
    (await db.query("select owner_user_id from rp_businesses where id=$1", [f.shop])).rows[0].owner_user_id;

  await assert.rejects(set(f.driver, true), /cuenta de comercio/);
  assert.equal(await role(partner), null);
  await set(partner, true);
  await set(partner, true); // twice changes nothing
  assert.deepEqual([await role(f.owner), await role(partner), await main()], ["owner", "owner", f.owner]);

  // The second owner can do what the first can: statistics, staff and scans.
  await db.query("select rp_business_stats($1,$2,now()-interval '1 day',now())", [partner, f.shop]);
  const hash = randomUUID(), again = randomUUID();
  for (const h of [hash, again])
    await db.query("insert into rp_business_invites(business_id,token_hash,created_by) values($1,$2,$3)", [f.shop, h, partner]);
  await db.query("select rp_accept_business_invite($1,$2)", [staff, hash]);
  assert.equal(await role(staff), "staff");
  await assert.rejects(
    db.query("select rp_business_stats($1,$2,now()-interval '1 day',now())", [staff, f.shop]),
    /No autorizado/,
  );
  // An owner who opens a staff link stays an owner.
  await assert.rejects(db.query("select rp_accept_business_invite($1,$2)", [partner, again]), /Ya eres responsable/);
  assert.equal(await role(partner), "owner");
  const token = (await issue(f)).token;
  await db.query("select rp_redeem_token($1,$2)", [partner, token]);

  // Saving the business's details leaves its owners alone.
  const values = { name: "Otro nombre", description: "", address: "Panamá", category: "comida" };
  await db.query("select rp_save_business($1,$2)", [f.shop, JSON.stringify(values)]);
  assert.deepEqual([await role(f.owner), await role(partner)], ["owner", "owner"]);

  // The first contact leaves: the next owner takes the place.
  await set(f.owner, false);
  assert.deepEqual([await role(f.owner), await role(partner), await main()], [null, "owner", partner]);
  await assert.rejects(set(f.owner, false), /ya no es responsable/);

  // The same when that person closes their account.
  await set(third, true);
  await db.query("select rp_close_profile($1,'La persona lo pidió')", [partner]);
  assert.deepEqual([await role(partner), await role(third), await main()], [null, "owner", third]);
  await assert.rejects(set(partner, true), /cuenta de comercio activa/);

  // One person can run two businesses; the last one out leaves it empty.
  const g = await fixture();
  await set(third, true, g.shop);
  assert.deepEqual([await role(third, g.shop), await role(third)], ["owner", "owner"]);
  await set(third, false);
  assert.equal(await main(), null);
  assert.equal(await role(third, g.shop), "owner");
});

test("a suspended driver can't spend points, be paid for inviting or lend their code", async () => {
  const f = await fixture(), invited = await user({ full_name: "Invitado" });
  await db.query("update rp_settings set value='false' where key='free_access'");
  try {
    await db.query("insert into rp_points(driver_id,points,reason,source) values($1,600,'benefit','prueba')", [f.driver]);
    const code = (await db.query("select rp_referral_code($1) as code", [f.driver])).rows[0].code;
    await db.query("select rp_set_referral($1,$2)", [invited, code]);
    await db.query("update rp_profiles set status='suspended' where id=$1", [f.driver]);
    await assert.rejects(db.query("select rp_redeem_points($1,7)", [f.driver]), /suspendido/);
    const other = await user({ full_name: "Otro" });
    await assert.rejects(db.query("select rp_set_referral($1,$2)", [other, code]), /no existe/);
    await db.query("update rp_profiles set status='verified' where id=$1", [invited]);
    await db.query("select rp_create_payment($1,$2,$3)", [invited, "susp01", "https://www.rideperks.app"]);
    await db.query("update rp_payment_orders set status='paid' where id='susp01'");
    const points = (await db.query("select sum(points)::int as n from rp_points where driver_id=$1", [f.driver])).rows[0].n;
    assert.equal(points, 600);
    assert.equal((await db.query("select rewarded_at from rp_referrals where referred_id=$1", [invited])).rows[0].rewarded_at, null);
    await db.query("update rp_profiles set status='verified' where id=$1", [f.driver]);
    await db.query("select rp_redeem_points($1,7)", [f.driver]);
  } finally {
    await db.query("update rp_settings set value='true' where key='free_access'");
  }
});

test("an invitation doesn't count for someone who already paid, from a closed account or another open one", async () => {
  await db.query("update rp_settings set value='false' where key='free_access'");
  try {
    const f = await fixture();
    const code = (await db.query("select rp_referral_code($1) as code", [f.driver])).rows[0].code;
    const phone = (id, value) => db.query("update rp_profiles set phone=$2, status='verified' where id=$1", [id, value]);
    const marks = (seed) => ["email", "phone"].map((k) => createHash("sha256").update(k + seed).digest("hex"));
    const invite = (id, sent) => db.query("select rp_set_referral($1,$2,$3)", [id, code, sent]);
    const remember = async (id, sent) =>
      (await db.query("select rp_remember_closed($1,$2) as n", [id, sent])).rows[0].n;

    // Whoever never paid leaves nothing behind.
    const visitor = await user(), [m1, m2] = marks("a");
    assert.equal(await remember(visitor, [m1, m2]), 0);
    assert.equal((await db.query("select 1 from rp_closed_marks")).rows.length, 0);

    // Whoever paid leaves two marks, tied to nobody, for twelve months.
    const paid = await user();
    await phone(paid, "+507 6111-2222");
    await pay(paid);
    assert.equal(await remember(paid, [m1, m2]), 2);
    await db.query("select rp_close_profile($1,'Solicitud del usuario')", [paid]);
    assert.deepEqual(
      (await db.query("select column_name c from information_schema.columns where table_name='rp_closed_marks' order by 1")).rows.map((r) => r.c),
      ["expires_at", "mark"],
    );
    const back = await user();
    await assert.rejects(invite(back, [marks("b")[0], m2]), /por primera vez/);
    await invite(await user(), marks("b"));
    await db.query("update rp_closed_marks set expires_at=now()-interval '1 day'");
    await invite(back, [m1, m2]);

    // The same phone in an account that is still open, written another way.
    const first = await user(), second = await user();
    await phone(first, "6333-4444");
    await phone(second, "(507) 6333 4444");
    await invite(second, []);
    await pay(first);
    const before = await points(f.driver, "referral");
    await pay(second);
    assert.equal(await points(f.driver, "referral"), before);
    const third = await user();
    await phone(third, "+50763334444");
    await assert.rejects(invite(third, []), /por primera vez/);
    // Nor by closing the account that paid before the other one pays: closing
    // erases the phone, so the other one's pending code goes first.
    const early = await user(), late = await user();
    await phone(early, "6777-8888");
    await phone(late, "+507 6777 8888");
    await invite(late, []);
    await pay(early);
    await remember(early, marks("c"));
    await db.query("select rp_close_profile($1,'Solicitud del usuario')", [early]);
    await pay(late);
    assert.equal(await points(f.driver, "referral"), before);

    // One's own code, from a second account.
    const own = await user();
    await phone(f.driver, "6555-6666");
    await phone(own, "+507 65556666");
    await assert.rejects(invite(own, []), /propio código/);

    // An empty phone is nobody's phone, and the two-argument call still works.
    const plain = await user();
    await db.query("select rp_set_referral($1,$2)", [plain, code]);
    await assert.rejects(db.query("insert into rp_closed_marks values('6111-2222',now())"), /check/);
  } finally {
    await db.query("update rp_settings set value='true' where key='free_access'");
  }
});
