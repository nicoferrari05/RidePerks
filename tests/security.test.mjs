import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { firstError, safeAdminNext, safeNext, signupSchema } from "../lib/platform/validation.ts";
import { benefitSchema } from "../lib/platform/catalog-validation.ts";
import { withoutEdges } from "../lib/platform/pasted-password.ts";
import { adminCsp, baseCsp } from "../lib/csp.mjs";
import {
  createSessionToken,
  verifySessionToken,
  verifyPassword,
} from "../lib/adminAuth.ts";
import {
  hashPin,
  pinProblem,
  createPinSession,
  readPinSession,
} from "../lib/pinAuth.ts";
import {
  normalizePin,
  pinInitials,
  suggestPin,
  PIN_ENTRY,
} from "../lib/platform/pin-format.ts";
import { parseBearer } from "../lib/platform/bearer.ts";
import { readInvite } from "../lib/platform/invite-link.ts";
import { ownerLinkProblem } from "../lib/platform/owner-link.ts";
import {
  checkRecoveryToken,
  createRecoveryToken,
  readRecoveryLink,
  recoveryLinkToken,
  RECOVERY_MAX_AGE,
} from "../lib/recovery.ts";
test("redirect destinations cannot leave driver/business routes", () => {
  for (const url of [
    "https://example.com",
    "//example.com",
    "/driver\\evil",
    "/driverx",
    "javascript:alert(1)",
    "/admin",
    "/driver\nheader",
  ])
    assert.equal(safeNext(url), "/driver/dashboard");
  assert.equal(safeNext("/driver/password"), "/driver/password");
  assert.equal(safeNext("/business"), "/business");
});
test("signup strips arbitrary role and rejects missing consent", () => {
  const base = {
    email: "DRIVER@example.com",
    password: "Lluvia en Colón #7",
    full_name: "Test Driver",
    phone: "+507 61234567",
    platform: "uber",
    terms: "on",
    role: "admin",
    status: "verified",
  };
  const result = signupSchema.parse(base);
  assert.equal(result.email, "driver@example.com");
  assert.equal(result.role, undefined);
  assert.equal(signupSchema.safeParse({ ...base, terms: "" }).success, false);
});
test("administrator tokens expire, resist tampering and rotate with secret", async () => {
  process.env.ADMIN_SESSION_SECRET = randomBytes(32).toString("hex");
  process.env.ADMIN_PASSWORD = "test-secret";
  const token = await createSessionToken();
  assert.equal(await verifySessionToken(token), true);
  assert.equal(await verifySessionToken(token + "x"), false);
  assert.equal(await verifySessionToken(undefined), false);
  const parts = token.split(".");
  parts[1] = "1";
  assert.equal(await verifySessionToken(parts.join(".")), false);
  process.env.ADMIN_SESSION_SECRET = randomBytes(32).toString("hex");
  assert.equal(await verifySessionToken(token), false);
  assert.equal(await verifyPassword("wrong"), false);
  assert.equal(await verifyPassword("test-secret"), true);
});
test("changing the admin password ends every open admin session", async () => {
  process.env.ADMIN_SESSION_SECRET = randomBytes(32).toString("hex");
  process.env.ADMIN_PASSWORD = "before";
  const token = await createSessionToken();
  assert.equal(await verifySessionToken(token), true);
  process.env.ADMIN_PASSWORD = "after";
  assert.equal(await verifySessionToken(token), false);
  assert.equal(await verifyPassword("before"), false);
  assert.equal(await verifyPassword("after"), true);
  // Without a password nobody comes in, whatever they bring.
  const open = await createSessionToken();
  delete process.env.ADMIN_PASSWORD;
  assert.equal(await verifySessionToken(open), false);
  assert.equal(await verifyPassword(""), false);
  // What signs a session can't be used as one, nor the other way round.
  process.env.ADMIN_PASSWORD = "after";
  assert.equal(await verifySessionToken(open.replace("v3.", "v2.")), false);
});
test("the admin's sign-in only sends to pages of the admin", () => {
  const home = "/admin/verifications";
  assert.equal(safeAdminNext("/admin/payments?mes=2026-12"), "/admin/payments?mes=2026-12");
  for (const url of [
    null,
    "",
    "https://example.com/admin",
    "//example.com/admin",
    "/admin\\@example.com",
    "/admin/../driver/dashboard",
    "/admin/..//example.com",
    "/administrator",
    "/admin\nheader",
    "javascript:alert(1)",
  ])
    assert.equal(safeAdminNext(url), home, String(url));
});
test("a password pasted with spaces or a line break around it is still tried clean", () => {
  assert.equal(withoutEdges("Clave-1234\n"), "Clave-1234");
  assert.equal(withoutEdges("  Clave-1234 "), "Clave-1234");
  assert.equal(withoutEdges("\u200BClave-1234\u00A0"), "Clave-1234");
  // Nothing around it, or a space of its own inside: only tried as typed.
  assert.equal(withoutEdges("Clave-1234"), null);
  assert.equal(withoutEdges("mi clave larga"), null);
  assert.equal(withoutEdges("   "), null);
});
test("a rule without its own message never answers in English", () => {
  const good = {
    id: "", business_id: "00000000-0000-4000-8000-000000000000", title: "Cambio de aceite",
    description: "Con filtro.", discount_label: "10%", terms: "Con cita.", category: "mantenimiento",
    savings_kind: "", savings_amount: "", regular_price: "", special_price: "", savings_percent: "", savings_cap: "",
    monthly_limit: "", valid_from: "", valid_until: "",
  };
  const say = (extra) => {
    const parsed = benefitSchema.safeParse({ ...good, ...extra });
    assert.equal(parsed.success, false, JSON.stringify(extra));
    return firstError(parsed.error);
  };
  assert.equal(say({ title: "a" }), "Nombre del beneficio: escribe al menos 2 letras.");
  assert.equal(say({ terms: "x".repeat(3001) }), "Condiciones: usa un máximo de 3000 letras.");
  assert.equal(say({ category: "otra-cosa" }), "Categoría: revisa este dato.");
  for (const extra of [{ monthly_limit: "0" }, { valid_from: "mañana" }, { business_id: "x" }, { description: undefined }])
    assert.doesNotMatch(say(extra), /expected|invalid|must|too |string|number/i);
});
test("the browser's rules: nothing frames us, and only this visit's scripts run in the admin", () => {
  for (const csp of [baseCsp, adminCsp("abc")]) {
    assert.match(csp, /frame-ancestors 'none'/);
    assert.match(csp, /object-src 'none'/);
    assert.match(csp, /base-uri 'self'/);
  }
  const scripts = adminCsp("abc").split("; ").find((rule) => rule.startsWith("script-src"));
  assert.match(scripts, /'nonce-abc' 'strict-dynamic'/);
  assert.doesNotMatch(scripts, /unsafe-inline|https?:/);
});
test("business PINs reject easy guesses and hash with the server secret", () => {
  process.env.ADMIN_SESSION_SECRET = randomBytes(32).toString("hex");
  for (const weak of [
    "482913", // six numbers: only for older PINs, not new ones
    "12345678",
    "98765432",
    "00000000",
    "AAAAAAAA",
    "ABABABAB",
    "ACRP-7K4", // normalized by callers; raw symbols are refused
    "ACRP7K4Q", // too short for a new PIN
    "ACRP7K4QM23",
    "acrp 7k4qm2",
    "ACRPAAAAAA", // the known prefix doesn't make up for a weak end
    "ACRPABABAB",
    "ACRP123456",
    "ACRP987654",
    "ACRPABCDEF",
  ])
    assert.notEqual(pinProblem(weak), null, weak);
  for (const ok of ["ACRP7K4QM2", "ATRP2M9XKT", "9081726453"])
    assert.equal(pinProblem(ok), null, ok);
  const hash = hashPin("ACRP7K4Q");
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.equal(hashPin("ACRP7K4Q"), hash);
  // Not case-sensitive, and spaces or dashes don't matter.
  assert.equal(hashPin("acrp7k4q"), hash);
  assert.equal(hashPin("ACRP-7K4Q"), hash);
  assert.notEqual(hashPin("ACRP7K4R"), hash);
  // Older all-number PINs keep the same hash they always had.
  assert.match(hashPin("482913"), /^[0-9a-f]{64}$/);
  process.env.ADMIN_SESSION_SECRET = randomBytes(32).toString("hex");
  assert.notEqual(hashPin("ACRP7K4Q"), hash);
});
test("the PIN format: initials, RP and six random characters", () => {
  assert.equal(pinInitials("Auto Centro"), "AC");
  assert.equal(pinInitials("AutoCentro"), "AC");
  assert.equal(pinInitials("AutoTec Service"), "AT");
  assert.equal(pinInitials("Óptica"), "OP");
  assert.equal(normalizePin(" acrp-7k4q "), "ACRP7K4Q");
  const seen = new Set();
  for (let i = 0; i < 50; i++) {
    const pin = suggestPin("Auto Centro");
    assert.match(pin, /^ACRP[A-HJ-KM-NP-Z2-9]{6}$/);
    assert.equal(pinProblem(pin), null, pin);
    seen.add(pin);
  }
  assert.ok(seen.size > 40);
  for (const ok of ["482913", "ACRP7K4Q", "ACRP7K4Q2M"]) assert.ok(PIN_ENTRY.test(ok), ok);
  for (const bad of ["12345", "ACRP7K4Q2M3", "ACRP_7K4"]) assert.ok(!PIN_ENTRY.test(bad), bad);
});
test("PIN sessions carry business and version, and resist tampering", () => {
  process.env.ADMIN_SESSION_SECRET = randomBytes(32).toString("hex");
  const business = "8f14e45f-ceea-4e7a-9f6a-2b5c1d3e4f50";
  const token = createPinSession(business, 3);
  assert.deepEqual(readPinSession(token), { businessId: business, version: 3 });
  const parts = token.split(".");
  for (const [i, value] of [
    [1, "00000000-0000-4000-8000-000000000000"],
    [2, "4"],
    [3, "1"],
    [4, "0".repeat(64)],
  ]) {
    const forged = [...parts];
    forged[i] = value;
    assert.equal(readPinSession(forged.join(".")), null);
  }
  assert.equal(readPinSession(undefined), null);
  assert.equal(readPinSession("p1.x"), null);
  process.env.ADMIN_SESSION_SECRET = randomBytes(32).toString("hex");
  assert.equal(readPinSession(token), null);
});
test("the app's bearer header is read strictly", () => {
  assert.equal(parseBearer("Bearer abc.DEF-1_2.x~y+z/="), "abc.DEF-1_2.x~y+z/=");
  assert.equal(parseBearer("bearer abc.def.ghi"), "abc.def.ghi");
  for (const value of [
    null,
    undefined,
    "",
    "Bearer",
    "Bearer ",
    "Basic abc",
    "Bearer abc def",
    "Bearer abc\ndef",
    "Bearer <script>",
    "Bearer " + "a".repeat(9000),
  ])
    assert.equal(parseBearer(value), null);
});
test("the recovery link's pass: one account, half an hour, no tampering", () => {
  process.env.ADMIN_SESSION_SECRET = randomBytes(32).toString("hex");
  const me = "11111111-1111-4111-8111-111111111111";
  const other = "22222222-2222-4222-8222-222222222222";
  const now = Date.now();
  const token = createRecoveryToken(me, now);
  assert.equal(checkRecoveryToken(token, me, now), true);
  assert.equal(checkRecoveryToken(token, other, now), false);
  assert.equal(checkRecoveryToken(token.replace(me, other), other, now), false);
  const [id, expires, signature] = token.split(".");
  assert.equal(
    checkRecoveryToken([id, Number(expires) + 60, signature].join("."), me, now),
    false,
  );
  assert.equal(
    checkRecoveryToken(token, me, now + (RECOVERY_MAX_AGE + 1) * 1000),
    false,
  );
  for (const bad of [undefined, null, "", "a.b.c", token + "0", me + ".9999999999." + "0".repeat(64)])
    assert.equal(checkRecoveryToken(bad, me, now), false, String(bad));
  process.env.ADMIN_SESSION_SECRET = randomBytes(32).toString("hex");
  assert.equal(checkRecoveryToken(token, me, now), false);
});
test("linking a new owner needs a confirmation for that same account", () => {
  const a = "account-a";
  const b = "account-b";
  assert.notEqual(ownerLinkProblem(null, a, null), null);
  assert.notEqual(ownerLinkProblem(null, a, "on"), null);
  assert.notEqual(ownerLinkProblem(a, b, a), null);
  assert.equal(ownerLinkProblem(a, b, b), null);
  // Keeping or removing the owner asks nothing.
  assert.equal(ownerLinkProblem(a, a, null), null);
  assert.equal(ownerLinkProblem(a, "", null), null);
});
test("a pasted staff invitation: the link, its message or the code alone", () => {
  const code = "0a".repeat(32);
  const link = "https://rideperks.app/business/join?invite=" + code;
  for (const ok of [link, " " + link + "\n", "Hola, entra aquí: " + link + " ¡gracias!", code, code.toUpperCase(), link + "&x=1"])
    assert.equal(readInvite(ok), code, ok);
  for (const bad of [undefined, null, {}, "", "hola", link.slice(0, -1), link + "0", "invite=" + code, "x".repeat(2001)])
    assert.equal(readInvite(bad), null, String(bad).slice(0, 80));
});
test("only a recovery link's token is taken from the address or the cookie", () => {
  const token = "a".repeat(56);
  assert.equal(recoveryLinkToken("recovery", token), token);
  assert.equal(recoveryLinkToken("signup", token), null);
  assert.equal(recoveryLinkToken(null, token), null);
  for (const bad of [null, undefined, "", "corto", "a".repeat(201), "a".repeat(30) + ";path=/", "a".repeat(30) + "\n"])
    assert.equal(readRecoveryLink(bad), null);
});
test("demo and deleted accounts have no mailbox; real ones do", async () => {
  const { deletedEmail, isDeletedEmail, isDemoEmail } = await import("../lib/deleted-email.ts");
  assert.ok(isDeletedEmail(deletedEmail("x")));
  assert.ok(isDemoEmail("revision.conductor@rideperks.app"));
  assert.ok(isDemoEmail("Nico.Comercio@RidePerks.app"));
  for (const real of ["hola@rideperks.app", "ana.conductor@gmail.com", null, "conductor@rideperks.app"])
    assert.equal(isDemoEmail(real), false);
});
