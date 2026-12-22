import { test } from "node:test";
import assert from "node:assert/strict";
import { panamaMonth, recapEmail, summaryEmail } from "../lib/monthly-text.ts";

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
  assert.equal(mail.subject, "$18.00 de ahorro promedio en noviembre");
  assert.match(mail.text, /^Hola, Ana\./);
  // The average is among those who used a benefit, and the email says so.
  assert.match(mail.text, /cada miembro que usó sus beneficios ahorró \$18\.00 en promedio/);
  assert.match(mail.text, /cuesta \$15 al mes, menos que ese ahorro promedio\./);
  assert.match(mail.text, /10% en aceite · Taller Uno/);
  assert.match(mail.text, /https:\/\/x\.test\/driver\/membership/);
  assert.match(mail.text, /https:\/\/x\.test\/stop$/);
  // Saving less than the price, or exactly the price: no "less than".
  for (const saved of [90, 150])
    assert.doesNotMatch(summaryEmail("Ana", "2026-11-01", { ...stats, saved }, "s", "h").text, /menos que/);
  // A quiet month: no savings claim, no "less than" line.
  const quiet = summaryEmail("", "2026-11-01", { ...stats, uses: 0, drivers: 0, saved: 0, top: [] }, "s", "h");
  assert.equal(quiet.subject, "Lo nuevo en RidePerks este mes");
  assert.match(quiet.text, /^Hola\. Este mes hay 12 beneficios en 7 comercios aliados\./);
  assert.doesNotMatch(quiet.text + quiet.html, /ahorró|menos que/);
});

test("a member's recap tells their own month, with a way out", () => {
  const recap = (r, name = "Ana María Pérez") =>
    recapEmail(name, "2026-12-01", { uses: 7, saved: 54.75, favorite: "Taller Uno", ...r }, "https://x.test/stop", "https://x.test");
  const mail = recap({});
  assert.equal(mail.subject, "Tu diciembre: ahorraste $54.75");
  assert.match(mail.text, /^Hola, Ana\. En diciembre ahorraste \$54\.75 con 7 beneficios\.\nTu membresía se pagó 3 veces\.\nTu comercio favorito: Taller Uno\./);
  assert.match(mail.text, /https:\/\/x\.test\/driver\/history/);
  assert.match(mail.text, /https:\/\/x\.test\/stop$/);
  for (const said of ["$54.75", "Tu membresía se pagó 3\u00a0veces.", "Taller Uno", "https://x.test/driver/history", "https://x.test/stop"])
    assert.ok(mail.html.includes(said), said);
  assert.equal(recap({ saved: 1234.5 }).subject, "Tu diciembre: ahorraste $1,234.50");
  // Names typed all in capitals or all in lower case.
  assert.match(recap({}, "ÁNGEL RUIZ").text, /^Hola, Ángel\./);
  assert.match(recap({}, "").text, /^Hola\. En diciembre/);
});

test("the recap counts whole times and never claims the membership paid for itself when it didn't", () => {
  const text = (saved, uses = 3) => recapEmail("Ana", "2026-12-01", { uses, saved, favorite: "Taller Uno" }, "s", "h");
  assert.match(text(15).text, /Tu membresía se pagó sola\./);
  assert.match(text(29.99).text, /Tu membresía se pagó sola\./);
  assert.match(text(30).text, /se pagó 2 veces\./);
  assert.match(text(44.99).text, /se pagó 2 veces\./);
  for (const saved of [0, 0.5, 14.99]) assert.doesNotMatch(text(saved).text + text(saved).html, /se pagó/);
  // Uses without an amount: the benefits are the headline, never "$0.00".
  const quiet = text(0, 1);
  assert.equal(quiet.subject, "Tu diciembre: 1 beneficio usado");
  assert.match(quiet.text, /usaste 1 beneficio\.\nLo usaste en: Taller Uno\./);
  assert.doesNotMatch(quiet.text + quiet.html, /\$0/);
  assert.equal(text(0, 21).subject, "Tu diciembre: 21 beneficios usados");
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

test("the summary email's HTML carries the brand layout, escapes text and keeps the way out", () => {
  const stats = { uses: 4, drivers: 2, saved: 40, benefits: 3, businesses: 2, top: [{ title: "<script>", business: "Taller", uses: 2 }] };
  const { html } = summaryEmail("Ana", "2026-11-01", stats, "https://x.test/stop?u=1&t=2", "https://x.test");
  assert.match(html, /rideperks-logo-color\.png/);
  assert.match(html, /https:\/\/x\.test\/stop\?u=1&amp;t=2/);
  assert.match(html, /https:\/\/x\.test\/driver\/membership/);
  assert.match(html, /\$20\.00/);
  assert.doesNotMatch(html, /<script>/);
});
