import { test } from "node:test";
import assert from "node:assert/strict";
import { chatLink, firstName, sinceLabel } from "../lib/platform/admin-text.ts";

test("chatLink adds Panama's code only to 8-digit phones", () => {
  assert.equal(chatLink("6123-4567", "Hola"), "https://wa.me/50761234567?text=Hola");
  assert.equal(chatLink("+507 6123-4567", "Hola"), "https://wa.me/50761234567?text=Hola");
  assert.equal(chatLink("+1 (305) 555-0100", "a b"), "https://wa.me/13055550100?text=a%20b");
  for (const none of [null, undefined, "", "123"]) assert.equal(chatLink(none, "x"), null);
});
test("firstName survives empty and padded names", () => {
  assert.equal(firstName("  Ana María Pérez"), "Ana");
  assert.equal(firstName(""), "");
  assert.equal(firstName(null), "");
});
test("sinceLabel counts days on Panama's calendar", () => {
  const now = Date.parse("2026-12-21T06:00:00Z"); // 1:00 a.m. in Panama
  assert.equal(sinceLabel("2026-12-21T05:30:00Z", now), "hoy");
  assert.equal(sinceLabel("2026-12-21T04:30:00Z", now), "ayer"); // 11:30 p.m. the day before
  assert.equal(sinceLabel("2026-12-09T15:00:00Z", now), "hace 12 días");
  assert.equal(sinceLabel("2026-09-20T15:00:00Z", now), "hace 3 meses");
  assert.equal(sinceLabel("2026-12-22T15:00:00Z", now), "hoy"); // a clock ahead
});
