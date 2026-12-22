// The shared email layout (December 22, 2026) and the recovery email.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { brandEmail, esc } from "../lib/email-layout.ts";
import { recoveryEmail } from "../lib/platform/recovery-text.ts";

const base = { site: "https://x.test/", preheader: "p", title: "Título", blocks: [] };

test("typed text is escaped everywhere, links included", () => {
  assert.equal(esc(`<b>"Ana" & 'Luis'</b>`), "&lt;b&gt;&quot;Ana&quot; &amp; &#39;Luis&#39;&lt;/b&gt;");
  const bad = "<script>x</script>";
  const html = brandEmail({
    site: "https://x.test",
    preheader: bad,
    title: bad,
    blocks: [
      { kind: "stat", value: bad, label: bad },
      { kind: "text", text: bad },
      { kind: "heading", text: bad },
      { kind: "stat", value: bad, label: bad },
      { kind: "rows", title: bad, rows: [{ label: bad, value: bad }] },
      { kind: "list", title: bad, items: [{ title: bad, detail: bad }] },
      { kind: "bars", bars: [{ label: bad, value: bad, share: 1 }] },
    ],
    action: { label: bad, url: 'https://x.test/?a=1&b="' },
    footnote: bad,
    footLink: { label: bad, url: "https://x.test/stop?u=1&t=2" },
  });
  assert.doesNotMatch(html, /<script/);
  assert.match(html, /href="https:\/\/x\.test\/\?a=1&amp;b=&quot;"/);
  assert.match(html, /stop\?u=1&amp;t=2/);
});

test("every email has one logo, one headline, one button and a solid blue under the gradient", () => {
  const html = brandEmail({ ...base, blocks: [{ kind: "stat", value: "$15.00", label: "l" }], action: { label: "Ir", url: "https://x.test/a" } });
  assert.equal(html.match(/<img /g).length, 1);
  assert.match(html, /src="https:\/\/x\.test\/brand\/rideperks-logo-color\.png"/);
  assert.equal(html.match(/<h1 /g).length, 1);
  assert.equal(html.match(/class="rp-button"/g).length, 1);
  assert.match(html, /bgcolor="#0066cc"/);
  assert.match(html, />x\.test<\/a>/);
  // A leading number is the headline: it's in the blue card, once.
  assert.equal(html.match(/\$15\.00/g).length, 1);
  assert.doesNotMatch(html, /Plus Jakarta/);
  // Only the brand's colours.
  const brand = ["#0b1220", "#0058b8", "#0066cc", "#0b6fd6", "#3d8fe0", "#8dc3e8", "#cfe5f7", "#f3f5f9", "#e3e8f0", "#5d6474", "#ffffff", "#000000"];
  for (const [color] of html.matchAll(/#[0-9a-f]{6}\b/gi)) assert.ok(brand.includes(color.toLowerCase()), color);
});

test("the recovery email says what it's for and carries its link", () => {
  const url = "https://x.test/auth/callback?type=recovery&token_hash=abc";
  const mail = recoveryEmail("https://x.test", url);
  assert.equal(mail.subject, "Cambia tu contraseña de RidePerks");
  assert.ok(mail.text.includes(url));
  assert.ok(mail.html.includes('href="' + esc(url) + '"'));
  assert.match(mail.text, /¿No fuiste tú\?/);
});

// Supabase only sends this one if Resend isn't set up. After a change to the
// layout: UPDATE_EMAIL_TEMPLATES=1 node --test tests/emails.test.mjs, then
// paste the file in Supabase (Authentication → Emails → Reset password).
test("Supabase's recovery template is the same email", () => {
  const file = new URL("../supabase/email-templates/recovery.html", import.meta.url);
  const { html } = recoveryEmail("https://www.rideperks.app", "{{ .ConfirmationURL }}");
  if (process.env.UPDATE_EMAIL_TEMPLATES) writeFileSync(file, html);
  assert.equal(readFileSync(file, "utf8").replaceAll("\r\n", "\n"), html);
  assert.deepEqual([...new Set(html.match(/\{\{[^}]*\}\}/g))], ["{{ .ConfirmationURL }}"]);
});
