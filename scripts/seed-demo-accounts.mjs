// Demo accounts for the team and the store reviewers (December 19, 2026,
// the user's list): a driver and a business account each for Gianco and
// Nicolás, and one pair for the Apple and Google reviewers. Every business
// account owns its own hidden test business (rp_businesses.is_test: only
// tester drivers see it, it never counts in public numbers), with two test
// benefits. Driver accounts are verified testers (is_tester); the reviewer's
// driver also gets lifetime access, since a reviewer won't verify or pay.
// The team's drivers get no free access, so they can try paying.
//
// Reviewers must never touch a real merchant's data: that's why the test
// businesses exist.
//
// Runs against whatever SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY point to
// (production in .env.local). Without --apply it only says what it would do.
//   node --env-file=.env.local scripts/seed-demo-accounts.mjs [--apply]
//
// Addresses on rideperks.app that needn't exist (the user, December 19,
// 2026): signing in doesn't need a mailbox; only the app's emails and
// password recovery wouldn't reach them, and the passwords are kept below.
//
// Passwords are generated for accounts it creates and written only to
// artifacts/privado/CUENTAS-DEMO.md (gitignored, this PC only), never
// printed. An existing account keeps its password. Re-running is safe: it
// finds what exists and creates only what's missing.
//
// PINs aren't set here: the PIN's hash uses the server's secret, so set them
// in Admin → the business → PIN ("Sugerir"), and note them in
// artifacts/privado/PINES-COMERCIOS.md.
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";

const apply = process.argv.includes("--apply");
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY (use --env-file=.env.local).");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const SECRETS = new URL("../artifacts/privado/CUENTAS-DEMO.md", import.meta.url);

const DRIVERS = [
  { who: "Gianco", email: "gianco.conductor@rideperks.app", name: "Gianco Prueba", phone: "+50760000101", lifetime: false },
  { who: "Nico", email: "nico.conductor@rideperks.app", name: "Nico Prueba", phone: "+50760000102", lifetime: false },
  { who: "Revisión (Apple y Google)", email: "revision.conductor@rideperks.app", name: "Revisión RidePerks", phone: "+50760000103", lifetime: true },
];
const BUSINESSES = [
  { who: "Gianco", email: "gianco.comercio@rideperks.app", name: "Gianco Comercio", phone: "+50760000201", shop: "Lavado de prueba Gianco" },
  { who: "Nico", email: "nico.comercio@rideperks.app", name: "Nico Comercio", phone: "+50760000202", shop: "Taller de prueba Nico" },
  { who: "Revisión (Apple y Google)", email: "revision.comercio@rideperks.app", name: "Revisión Comercio", phone: "+50760000203", shop: "Comercio de prueba RidePerks" },
];
// Two test benefits per test business: a fixed saving and a percentage.
const BENEFITS = [
  {
    title: "$5 de descuento en el lavado completo",
    description: "Beneficio de prueba para revisar la app. No es una oferta real.",
    discount_label: "$5 de descuento",
    savings_kind: "amount",
    savings_amount: 5,
  },
  {
    title: "10% en el cambio de aceite",
    description: "Beneficio de prueba para revisar la app. No es una oferta real.",
    discount_label: "10% de descuento",
    savings_kind: "percent",
    savings_percent: 10,
    regular_price: 40,
    savings_cap: 10,
  },
];

const password = () => "Rp-" + randomBytes(12).toString("base64url");
const created = [];

async function findUser(email) {
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

async function ensureUser(a, role) {
  const found = await findUser(a.email);
  if (found) {
    console.log(`  ${a.email}: exists (${found.id})`);
    return found.id;
  }
  if (!apply) {
    console.log(`  ${a.email}: would create`);
    return null;
  }
  const pass = password();
  const { data, error } = await db.auth.admin.createUser({
    email: a.email,
    password: pass,
    email_confirm: true,
    user_metadata: { full_name: a.name, phone: a.phone, platform: role === "business" ? "multiple" : "uber" },
  });
  if (error || !data.user) throw error ?? new Error("createUser returned no user");
  created.push({ who: a.who, role, email: a.email, pass });
  console.log(`  ${a.email}: created (${data.user.id})`);
  return data.user.id;
}

async function update(table, values, column, id) {
  if (!apply || !id) return console.log(`    would update ${table}: ${JSON.stringify(values)}`);
  const { error } = await db.from(table).update(values).eq(column, id);
  if (error) throw error;
}

async function main() {
  console.log((apply ? "APPLYING to " : "Dry run (add --apply to write) on ") + url.replace(/\/\/(\w{4})\w+/, "//$1…"));
  const admins = await db.from("rp_admin_users").select("user_id").eq("is_active", true).limit(1);
  if (admins.error || !admins.data?.length) throw admins.error ?? new Error("No active admin to sign the access grant.");
  const admin = admins.data[0].user_id;
  const now = new Date().toISOString();
  // Same as a sign-up (lib/platform/legal.ts, December 19, 2026).
  const legal = { terms_version: "2026-12-12", privacy_version: "2026-12-19", legal_accepted_at: now };

  console.log("\nDrivers");
  for (const d of DRIVERS) {
    const id = await ensureUser(d, "driver");
    await update("rp_profiles", { role: "driver", status: "verified", is_tester: true, ...legal }, "id", id);
    if (!d.lifetime) continue;
    if (id) {
      const has = await db.from("rp_access_grants").select("id").eq("driver_id", id).eq("lifetime", true).eq("status", "active").maybeSingle();
      if (has.data) {
        console.log("    lifetime access: already");
        continue;
      }
    }
    if (!apply || !id) {
      console.log("    would grant lifetime access");
      continue;
    }
    const grant = await db.from("rp_access_grants").insert({
      driver_id: id,
      kind: "lifetime",
      starts_at: now,
      ends_at: null,
      lifetime: true,
      reason: "Cuenta de revisión de las tiendas (Apple y Google)",
      created_by: admin,
    });
    if (grant.error) throw grant.error;
    console.log("    lifetime access granted");
  }

  console.log("\nBusinesses");
  for (const b of BUSINESSES) {
    const owner = await ensureUser(b, "business");
    await update("rp_profiles", { role: "business", status: "verified", ...legal }, "id", owner);
    let shopId = null;
    if (owner) {
      const shop = await db.from("rp_businesses").select("id,name,is_test").eq("owner_user_id", owner).maybeSingle();
      if (shop.error) throw shop.error;
      if (shop.data) {
        shopId = shop.data.id;
        console.log(`    business: "${shop.data.name}" exists (${shopId}, is_test ${shop.data.is_test})`);
        if (!shop.data.is_test) throw new Error(`${b.email} owns a business that isn't a test business; stopping.`);
      }
    }
    if (!shopId) {
      if (!apply || !owner) {
        console.log(`    would create hidden test business "${b.shop}" with ${BENEFITS.length} test benefits`);
        continue;
      }
      const shop = await db
        .from("rp_businesses")
        .insert({
          name: b.shop,
          description: "Comercio de prueba para revisar la app. No es un negocio real.",
          category: "mantenimiento",
          address: "Ciudad de Panamá (comercio de prueba)",
          phone: b.phone,
          owner_user_id: owner,
          is_active: true,
          is_test: true,
        })
        .select("id")
        .single();
      if (shop.error) throw shop.error;
      shopId = shop.data.id;
      console.log(`    hidden test business "${b.shop}" created (${shopId})`);
    }
    for (const benefit of BENEFITS) {
      const has = await db.from("rp_benefits").select("id").eq("business_id", shopId).eq("title", benefit.title).maybeSingle();
      if (has.data) {
        console.log(`    benefit "${benefit.title}": exists`);
        continue;
      }
      if (!apply) {
        console.log(`    would create benefit "${benefit.title}"`);
        continue;
      }
      const row = await db.from("rp_benefits").insert({
        business_id: shopId,
        category: "mantenimiento",
        terms: "Beneficio de prueba, solo para el equipo de RidePerks y la revisión de las tiendas.",
        monthly_limit: 100,
        is_active: true,
        ...benefit,
      });
      if (row.error) throw row.error;
      console.log(`    benefit "${benefit.title}": created`);
    }
  }

  if (created.length) {
    mkdirSync(new URL(".", SECRETS), { recursive: true });
    if (!existsSync(SECRETS))
      writeFileSync(
        SECRETS,
        "# Cuentas demo y de revisión (solo este PC, nunca en el repo)\n\n" +
          "Creadas por scripts/seed-demo-accounts.mjs. Comercios de prueba ocultos (is_test).\n\n" +
          "| Quién | App | Correo | Contraseña | Creada |\n|---|---|---|---|---|\n",
      );
    for (const c of created)
      appendFileSync(SECRETS, `| ${c.who} | ${c.role === "driver" ? "RidePerks (conductor)" : "RidePerks Comercios"} | ${c.email} | ${c.pass} | ${now.slice(0, 10)} |\n`);
    console.log(`\n${created.length} new password(s) written to artifacts/privado/CUENTAS-DEMO.md (not shown here).`);
  }
  console.log("\nDone." + (apply ? "" : " Nothing was written."));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
