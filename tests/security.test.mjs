import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { safeNext, signupSchema } from "../lib/platform/validation.ts";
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
    "ACRP7K4Q2M3",
    "acrp 7k4q",
  ])
    assert.notEqual(pinProblem(weak), null, weak);
  for (const ok of ["ACRP7K4Q", "ATRP2M9X", "ACRP7K4Q2M", "90817264"])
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
test("the PIN format: initials, RP and four random characters", () => {
  assert.equal(pinInitials("Auto Centro"), "AC");
  assert.equal(pinInitials("AutoCentro"), "AC");
  assert.equal(pinInitials("AutoTec Service"), "AT");
  assert.equal(pinInitials("Óptica"), "OP");
  assert.equal(normalizePin(" acrp-7k4q "), "ACRP7K4Q");
  const seen = new Set();
  for (let i = 0; i < 50; i++) {
    const pin = suggestPin("Auto Centro");
    assert.match(pin, /^ACRP[A-HJ-KM-NP-Z2-9]{4}$/);
    assert.equal(pinProblem(pin) === null || new Set(pin).size < 4, true);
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
