import { test } from "node:test";
import assert from "node:assert/strict";
import { tierFor, tierLabel } from "../lib/platform/tier-rules.ts";

const now = Date.parse("2026-12-04T12:00:00Z");
const inDays = (d) => new Date(now + d * 86400000).toISOString();

test("no paid order means no badge", () => {
  assert.equal(tierFor([], inDays(10), now), null);
});

test("months count paid time already lived, not paid time ahead", () => {
  // Just paid one month: Bronce, nothing lived yet.
  const first = tierFor(["monthly"], inDays(30), now);
  assert.equal(first.id, "bronce");
  assert.equal(first.months, 0);
  assert.equal(tierLabel(first), "Conductor Bronce");
  assert.deepEqual(first.next, { name: "Plata", months: 6 });
  // A fresh annual payment is not Oro on day one.
  assert.equal(tierFor(["annual"], inDays(365), now).id, "bronce");
  // Six months lived: Plata.
  const six = tierFor(Array(7).fill("monthly"), inDays(20), now);
  assert.equal(six.id, "plata");
  assert.equal(six.months, 6);
  assert.equal(tierLabel(six), "Conductor Plata · 6 meses");
});

test("an annual plan reaches Oro once lived, and a lapse keeps the months", () => {
  const lived = tierFor(["annual", "monthly"], inDays(-40), now);
  assert.equal(lived.id, "oro");
  assert.equal(lived.months, 13);
  assert.equal(lived.next, null);
  assert.equal(tierFor(["monthly"], inDays(-90), now).months, 1);
});
