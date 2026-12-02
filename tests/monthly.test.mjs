import { test } from "node:test";
import assert from "node:assert/strict";
import { panamaMonth, summaryEmail } from "../lib/monthly-text.ts";

process.env.ADMIN_SESSION_SECRET = "x".repeat(40);
const { checkUnsubscribe, unsubscribeUrls } = await import("../lib/unsubscribe.ts");

test("the month rolls over in Panama time, not UTC", () => {
  // 1 Jan 2027 03:00 UTC is still 31 Dec 2026 in Panama (UTC-5).
  assert.deepEqual(panamaMonth(new Date("2027-01-01T03:00:00Z")), { day: 31, lastMonth: "2026-11-01" });
  assert.deepEqual(panamaMonth(new Date("2027-01-01T06:00:00Z")), { day: 1, lastMonth: "2026-12-01" });
  assert.deepEqual(panamaMonth(new Date("2026-03-01T12:00:00Z")), { day: 1, lastMonth: "2026-02-01" });
});

test("the summary email shows the members' average savings and a way out", () => {
  const stats = {
    uses: 40,
    drivers: 10,
    saved: 180,
    benefits: 12,
    businesses: 7,
    top: [{ title: "10% en aceite", business: "Taller Uno", uses: 9 }],
  };
  const mail = summaryEmail("Ana María Pérez", "2026-11-01", stats, "https://x.test/stop", "https://x.test");
  assert.equal(mail.subject, "En noviembre los miembros ahorraron $18.00 en promedio");
  assert.match(mail.text, /^Hola, Ana\./);
  assert.match(mail.text, /\$180\.00 en total: \$18\.00 cada uno/);
  assert.match(mail.text, /menos de lo que ahorró en promedio/);
  assert.match(mail.text, /10% en aceite · Taller Uno/);
  assert.match(mail.text, /https:\/\/x\.test\/driver\/membership/);
  assert.match(mail.text, /https:\/\/x\.test\/stop$/);
  // A quiet month: no savings claim, no "less than" line.
  const quiet = summaryEmail("", "2026-11-01", { ...stats, uses: 0, drivers: 0, saved: 0, top: [] }, "s", "h");
  assert.equal(quiet.subject, "Lo nuevo en RidePerks este mes");
  assert.doesNotMatch(quiet.text, /ahorraron|menos de lo que/);
});

test("unsubscribe links are signed per person", () => {
  const id = "0b7a2f3c-1d2e-4f50-8a9b-0c1d2e3f4a5b";
  const other = "1b7a2f3c-1d2e-4f50-8a9b-0c1d2e3f4a5b";
  const { page, oneClick } = unsubscribeUrls("https://rideperks.app", id);
  const t = new URL(page).searchParams.get("t");
  assert.equal(new URL(page).pathname, "/unsubscribe");
  assert.equal(new URL(oneClick).pathname, "/api/email/unsubscribe");
  assert.equal(checkUnsubscribe(id, t), true);
  assert.equal(checkUnsubscribe(other, t), false);
  assert.equal(checkUnsubscribe(id, t.slice(0, -1) + (t.endsWith("A") ? "B" : "A")), false);
  assert.equal(checkUnsubscribe(id, null), false);
  assert.equal(checkUnsubscribe("not-an-id", t), false);
});

test("the summary email's HTML carries the brand layout, escapes text and keeps the way out", async () => {
  const { brandEmail, esc } = await import("../lib/email-layout.ts");
  assert.equal(esc(`<b>"Ana" & 'Luis'</b>`), "&lt;b&gt;&quot;Ana&quot; &amp; &#39;Luis&#39;&lt;/b&gt;");
  const stats = { uses: 4, drivers: 2, saved: 40, benefits: 3, businesses: 2, top: [{ title: "<script>", business: "Taller", uses: 2 }] };
  const { html } = summaryEmail("Ana", "2026-11-01", stats, "https://x.test/stop?u=1&t=2", "https://x.test");
  assert.match(html, /rideperks-lockup-navy\.png/);
  assert.match(html, /https:\/\/x\.test\/stop\?u=1&amp;t=2/);
  assert.match(html, /https:\/\/x\.test\/driver\/membership/);
  assert.match(html, /\$20\.00/);
  assert.doesNotMatch(html, /<script>/);
  const plain = brandEmail({ site: "https://x.test/", preheader: "p", title: "T", blocks: [] });
  assert.match(plain, /X\.TEST<\/a>/);
});
