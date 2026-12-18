// Membership notices (December 18, 2026): Inicio's renewal card and the
// daily job's "vence pronto" / "venció" notices show at the right moments,
// never for lifetime, free or blocked accounts, and never after renewing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { membershipNotice, needsPaid, RENEW_WINDOW_DAYS } from "../lib/platform/driver-rules.ts";
import { inBatches, noticeFor } from "../lib/platform/membership-notice-rules.ts";

const DAY = 86400000;
// 10:00 in Panama (UTC-5) on December 18, 2026.
const now = new Date("2026-12-18T15:00:00Z");
const at = (ms) => new Date(now.getTime() + ms).toISOString();
const enabled = (valid_until, extra = {}) => ({ status: "enabled", lifetime: false, valid_until, ...extra });

test("Inicio's card: nothing while more than the renewal window is left", () => {
  assert.equal(membershipNotice(enabled(at(RENEW_WINDOW_DAYS * DAY)), true, now), null);
  assert.equal(membershipNotice(enabled(at(20 * DAY)), true, now), null);
});

test("Inicio's card: today, tomorrow, a date, then 'venció'", () => {
  // 23:00 tonight in Panama is still today.
  assert.equal(membershipNotice(enabled("2026-12-19T04:00:00Z"), true, now).title, "Tu membresía vence hoy");
  assert.equal(membershipNotice(enabled("2026-12-19T15:00:00Z"), true, now).title, "Tu membresía vence mañana");
  const in5 = membershipNotice(enabled(at(5 * DAY)), true, now);
  assert.equal(in5.kind, "expiring");
  assert.equal(in5.title, "Tu membresía vence el 23 de diciembre");
  assert.equal(in5.href, "/driver/membership?pagar=1");
  const gone = membershipNotice(enabled(at(-2 * DAY)), true, now);
  assert.equal(gone.kind, "expired");
  assert.equal(gone.title, "Tu membresía venció el 16 de diciembre");
});

test("Inicio's card: never for lifetime, free, blocked, unverified or never-paid accounts", () => {
  assert.equal(membershipNotice(enabled(at(DAY), { lifetime: true }), true, now), null);
  assert.equal(membershipNotice(enabled(at(DAY), { free: true }), true, now), null);
  assert.equal(membershipNotice({ status: "blocked", lifetime: false, valid_until: at(DAY) }, true, now), null);
  assert.equal(membershipNotice(enabled(at(DAY)), false, now), null);
  assert.equal(membershipNotice(enabled(null), true, now), null);
});

test("daily notices: the right text, the last plan, and nothing after renewing", () => {
  const row = { driver_id: "d1", valid_until: at(2.5 * DAY) };
  const soon = noticeFor(row, "expiring", enabled(row.valid_until, { has_access: true }), "annual");
  assert.equal(soon.title, "Tu membresía vence el 20 de diciembre");
  assert.equal(soon.href, "/driver/membership?plan=annual&pagar=1");
  // Renewed since the job read the list: the access now ends later.
  assert.equal(noticeFor(row, "expiring", enabled(at(32 * DAY), { has_access: true }), "monthly"), null);
  const ended = { driver_id: "d2", valid_until: at(-0.5 * DAY) };
  const gone = noticeFor(ended, "expired", enabled(ended.valid_until, { has_access: false }), "monthly");
  // 12 hours before 10:00 in Panama is 22:00 the day before.
  assert.equal(gone.title, "Tu membresía venció el 17 de diciembre");
  assert.equal(gone.href, "/driver/membership?plan=monthly&pagar=1");
  // Free access turned on for everyone: no "venció".
  assert.equal(noticeFor(ended, "expired", enabled(ended.valid_until, { has_access: true }), "monthly"), null);
  assert.equal(noticeFor(ended, "expired", enabled(ended.valid_until, { lifetime: true }), "monthly"), null);
  assert.equal(noticeFor(ended, "expired", { status: "blocked" }, "monthly"), null);
  assert.equal(noticeFor(ended, "expired", null, "monthly"), null);
});

test("inBatches keeps the order and never runs more than the limit at once", async () => {
  let running = 0, peak = 0;
  const out = await inBatches([...Array(50).keys()], 8, async (n) => {
    running++;
    peak = Math.max(peak, running);
    await new Promise((r) => setTimeout(r, (n * 7) % 5));
    running--;
    return n * 2;
  });
  assert.deepEqual(out, [...Array(50).keys()].map((n) => n * 2));
  assert.ok(peak <= 8 && peak > 1, "peak " + peak);
  assert.deepEqual(await inBatches([], 8, async () => 1), []);
});

test("a percentage use asks for the amount only while it can still be written", () => {
  const base = { savings_percent: 10, savings_amount: null, purchase_amount: null, redeemed_at: at(-DAY) };
  assert.equal(needsPaid(base, now.getTime()), true);
  assert.equal(needsPaid({ ...base, savings_amount: 4 }, now.getTime()), false);
  assert.equal(needsPaid({ ...base, purchase_amount: 40 }, now.getTime()), false);
  assert.equal(needsPaid({ ...base, savings_percent: null }, now.getTime()), false);
  assert.equal(needsPaid({ ...base, redeemed_at: at(-31 * DAY) }, now.getTime()), false);
});
