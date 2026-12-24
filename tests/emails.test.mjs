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
      { kind: "stat", value: bad, label: bad },
      { kind: "rows", title: bad, rows: [{ label: bad, value: bad }] },
      { kind: "list", title: bad, items: [{ title: bad, detail: bad }] },
      { kind: "bars", title: bad, bars: [{ label: bad, value: bad, share: 1 }] },
    ],
    action: { label: bad, url: 'https://x.test/?a=1&b="' },
    footnote: bad,
    footLink: { label: bad, url: "https://x.test/stop?u=1&t=2" },
  });
  assert.doesNotMatch(html, /<script/);
  assert.match(html, /href="https:\/\/x\.test\/\?a=1&amp;b=&quot;"/);
  assert.match(html, /stop\?u=1&amp;t=2/);
});

test("every email has one white logo on the blue, one headline, one button and a solid blue under the waves", () => {
  const html = brandEmail({ ...base, blocks: [{ kind: "stat", value: "$15.00", label: "l" }], action: { label: "Ir", url: "https://x.test/a" } });
  assert.equal(html.match(/<img /g).length, 1);
  // White, inside the blue card: a dark logo on the page vanished in dark mode.
  assert.match(html, /src="https:\/\/x\.test\/brand\/rideperks-logo-white\.png"/);
  assert.ok(html.indexOf('class="rp-card"') < html.indexOf("rideperks-logo-white.png"));
  // Gmail drops a whole style that carries url().
  assert.doesNotMatch(html, /url\(/);
  assert.equal(html.match(/<h1 /g).length, 1);
  assert.equal(html.match(/class="rp-button"/g).length, 1);
  assert.match(html, /bgcolor="#0066cc"/);
  assert.match(html, />x\.test<\/a>/);
  // A leading number is the headline: it's in the blue card, once.
  assert.equal(html.match(/\$15\.00/g).length, 1);
  assert.doesNotMatch(html, /Plus Jakarta/);
  // Only the brand's colours.
  const brand = ["#0b1220", "#0058b8", "#0066cc", "#0b6fd6", "#3d8fe0", "#8dc3e8", "#e6f0fb", "#f3f5f9", "#dfe4ec", "#5d6474", "#ffffff", "#000000", "#161d2b", "#2a3242", "#a4abb8"];
  // (The waves blend the brand's blues: their steps aren't in the list.)
  const plain = html.replace(/background-image:[^;]+;/g, "");
  for (const [color] of plain.matchAll(/#[0-9a-f]{6}\b/gi)) assert.ok(brand.includes(color.toLowerCase()), color);
});

test("every colour the dark mode changes has a tag to change", () => {
  const html = brandEmail({
    ...base,
    blocks: [
      { kind: "stat", value: "$15.00", label: "l" },
      { kind: "text", text: "t" },
      { kind: "rows", rows: [{ label: "a", value: "b" }, { label: "c", value: "d" }] },
      { kind: "list", title: "t", items: [{ title: "a", detail: "b" }, { title: "c", detail: "d" }] },
      { kind: "bars", title: "t", bars: [{ label: "a", value: "b", share: 1 }, { label: "c", value: "d", share: 0.3, soft: true }] },
    ],
    action: { label: "Ir", url: "https://x.test/a" },
    footnote: "f",
  });
  const [, body] = html.split("</head>");
  const dark = html.match(/prefers-color-scheme:dark\)\{(.*)\}/)[1];
  for (const [, name] of dark.matchAll(/\.(rp-[a-z-]+)/g)) assert.match(body, new RegExp('class="[^"]*\\b' + name + "\\b"), name);
  // Dark ink, grey text, pale boxes and lines never appear without their class.
  const needs = { "color:#0b1220": "rp-ink", "color:#5d6474": "rp-mute", "background-color:#f3f5f9": "rp-box", "solid #dfe4ec": "rp-line" };
  for (const [tag] of body.matchAll(/<(?:p|h1|h2|td|table)\b[^>]*>/g))
    for (const [style, name] of Object.entries(needs))
      if (new RegExp("(?<!-)" + style).test(tag)) assert.ok(tag.includes(name), tag);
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
