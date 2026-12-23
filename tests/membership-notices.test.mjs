// Membership notices (December 18, 2026): Inicio's renewal card and the
// daily job's "vence pronto" / "venció" notices show at the right moments,
// never for lifetime, free or blocked accounts, and never after renewing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { membershipNotice, RENEW_WINDOW_DAYS } from "../lib/platform/driver-rules.ts";
import { inBatches, noticeFor, noticeWindows } from "../lib/platform/membership-notice-rules.ts";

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

test("a daily run that is late or missing leaves nobody without a notice, and nobody gets it twice", () => {
  // Someone whose membership ends at any moment is seen by two runs in a row
  // of each notice, so one can fail and the other still catches them.
  const first = noticeWindows(now.getTime()), next = noticeWindows(now.getTime() + DAY + 5 * 3600000);
  for (const kind of ["expiring", "expired", "week", "month"]) {
    assert.equal(first[kind].until - first[kind].from, 2 * DAY);
    assert.ok(next[kind].from < first[kind].until, "the next run, five hours late, starts before this one's end");
  }
  // Same words on both days: that is what tells a sent one apart.
  const row = { driver_id: "d1", valid_until: at(2.9 * DAY) };
  const title = (days) =>
    noticeFor({ ...row }, "expiring", enabled(row.valid_until, { has_access: true }), "monthly", new Date(now.getTime() + days * DAY))?.title;
  assert.equal(title(0), title(1.8));
  // Last year's notice for the same date is older than what counts as sent.
  assert.ok(now.getTime() - 365 * DAY < first.sentSince);
});

test("a week and a month after it ended: what they saved, or the free days their points buy", () => {
  const row = { driver_id: "d3", valid_until: at(-8 * DAY) };
  const gone = enabled(row.valid_until, { has_access: false });
  const week = noticeFor(row, "week", gone, "monthly", { saved: 34.2, points: 120 });
  assert.equal(week.title, "Tus descuentos te esperan");
  assert.match(week.body, /^Ya ahorraste \$34\.20 con RidePerks\. Renueva/);
  assert.equal(week.href, "/driver/membership?plan=monthly&pagar=1");
  const points = noticeFor(row, "month", gone, "monthly", { saved: 34.2, points: 625 });
  assert.equal(points.href, "/driver/rewards");
  assert.match(points.body, /625 puntos: canjéalos .* 7 días sin pagar/);
  assert.match(noticeFor(row, "month", gone, "monthly", { points: 2100 }).body, /30 días sin pagar/);
  // Nothing saved yet: no "$0.00". Back, blocked or permanent: no notice.
  assert.doesNotMatch(noticeFor(row, "week", gone, "monthly").body, /\$/);
  assert.equal(noticeFor(row, "week", enabled(at(20 * DAY), { has_access: true }), "monthly"), null);
  assert.equal(noticeFor(row, "week", enabled(row.valid_until, { has_access: true }), "monthly"), null);
  assert.equal(noticeFor(row, "month", { status: "suspended" }, "monthly"), null);
  // The first two say it as well.
  assert.match(noticeFor(row, "expired", gone, "monthly", { saved: 12 }).body, /^Ya ahorraste \$12\.00/);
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
