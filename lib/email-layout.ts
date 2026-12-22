// The branded HTML for every RidePerks email (redesigned December 22, 2026 to
// look like the app's Inicio): the logo, one blue card with the headline (and
// its big number, when there is one), a few lines, one button and quiet small
// print. Every email also keeps a plain-text version. Brand values live here,
// so a new brand book only touches this file. No server imports: tests use it.
//
// What keeps it right in every mail app:
//  * Tables and inline styles do all the work. The <style> tags only add
//    polish; a client that drops them still shows the whole design.
//  * Outlook for Windows ignores gradients and round corners: it gets the
//    solid blue, square corners and Arial.
//  * It's a light design. Gmail repaints emails in dark mode anyway, so the
//    logo sits on its own white tile and the card's text is protected (see
//    GMAIL below).

const FONT = "Geist,'Helvetica Neue',Helvetica,Arial,sans-serif";
const INK = "#0b1220";
const MUTED = "#5d6474";
const LINE = "#e3e8f0";
const BLUE = "#0066cc";
const PALE = "#8dc3e8";
// Light at the top right, away from the text: white stays readable on it.
const GLOW = "radial-gradient(130% 120% at 100% 0%,#3d8fe0 0%,#0b6fd6 32%,#0066cc 58%,#0058b8 100%)";

const SIDE = 20;

export function esc(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type EmailBlock =
  | { kind: "text"; text: string }
  | { kind: "heading"; text: string }
  /** A big number with its label. First in the email, it's the headline. */
  | { kind: "stat"; value: string; label: string }
  /** Short rows: label on the left, value on the right. */
  | { kind: "rows"; title?: string; rows: { label: string; value?: string }[] }
  /** Items on two lines: a name (any length) and what it belongs to. */
  | { kind: "list"; title?: string; items: { title: string; detail?: string }[] }
  /** Amounts side by side as bars; `share` is the bar's length, 0 to 1. */
  | { kind: "bars"; bars: { label: string; value: string; share: number; soft?: boolean }[] };

const type = (size: number, line: number, color: string, extra = "") =>
  `font-family:${FONT};font-size:${size}px;line-height:${line}px;mso-line-height-rule:exactly;color:${color};${extra}`;

const table = (inner: string, attrs = 'width="100%"') =>
  `<table role="presentation" ${attrs} cellpadding="0" cellspacing="0" border="0">${inner}</table>`;

/** Escaped, and a short last word ("veces.", "2026.") never sits alone on a line. */
const headline = (text: string) =>
  esc(text.replace(/ (\S+) (\S+)$/, (all, a: string, b: string) => (a.length + b.length < 12 ? ` ${a}\u00a0${b}` : all)));

const heading = (text: string) =>
  `<h2 style="margin:0;${type(24, 30, INK, "font-weight:600;letter-spacing:-0.6px;")}">${headline(text)}</h2>`;

/** Long amounts get a smaller size, so they fit any phone. */
function numberSize(value: string) {
  if (value.length <= 7) return 72;
  if (value.length <= 9) return 58;
  return value.length <= 12 ? 44 : 34;
}

function number(value: string, color: string) {
  const size = numberSize(value);
  // The nudge lines the "$" up with the text around it; .rp-number is for 320px phones.
  return `<p${size > 48 ? ' class="rp-number"' : ""} style="margin:0 0 0 ${value.startsWith("$") ? -Math.round(size / 28) : 0}px;${type(size, size + 4, color, `font-weight:600;letter-spacing:-${(size / 24).toFixed(1)}px;`)}">${esc(value)}</p>`;
}

function block(b: EmailBlock): string {
  if (b.kind === "text") return `<p style="margin:0;${type(17, 27, MUTED)}">${esc(b.text)}</p>`;
  if (b.kind === "heading") return heading(b.text);
  if (b.kind === "stat")
    return number(b.value, INK) + `<p style="margin:8px 0 0;${type(17, 25, MUTED)}">${esc(b.label)}</p>`;
  if (b.kind === "bars")
    return b.bars
      .map((bar, i) => {
        const width = Math.round(Math.min(Math.max(bar.share, 0.02), 1) * 100);
        return (
          table(
            `<tr><td style="padding:${i ? 20 : 0}px 0 8px;${type(16, 22, MUTED)}">${esc(bar.label)}</td>` +
              `<td align="right" style="padding:${i ? 20 : 0}px 0 8px 16px;${type(16, 22, INK, "font-weight:600;white-space:nowrap;")}">${esc(bar.value)}</td></tr>`,
          ) +
          table(
            `<tr><td width="${width}%" height="12" bgcolor="${bar.soft ? PALE : BLUE}" style="width:${width}%;height:12px;background-color:${bar.soft ? PALE : BLUE};border-radius:6px;font-size:0;line-height:12px;">&nbsp;</td>` +
              (width < 100 ? `<td style="font-size:0;line-height:12px;">&nbsp;</td>` : "") +
              `</tr>`,
          )
        );
      })
      .join("\n");
  const title = b.title ? `<div style="padding:0 0 8px;">${heading(b.title)}</div>` : "";
  const line = (i: number) => (i ? `border-top:1px solid ${LINE};` : "");
  if (b.kind === "list")
    return (
      title +
      table(
        b.items
          .map(
            (item, i) =>
              `<tr><td style="${line(i)}padding:16px 0;"><p style="margin:0;${type(17, 24, INK, "font-weight:600;")}">${esc(item.title)}</p>` +
              (item.detail ? `<p style="margin:2px 0 0;${type(16, 23, MUTED)}">${esc(item.detail)}</p>` : "") +
              `</td></tr>`,
          )
          .join("\n"),
      )
    );
  return (
    title +
    table(
      b.rows
        .map(
          (r, i) =>
            `<tr><td valign="top" style="${line(i)}padding:16px 0;${type(16, 23, MUTED, r.label.length <= 20 ? "white-space:nowrap;" : "")}">${esc(r.label)}</td>` +
            `<td valign="top" align="right" style="${line(i)}padding:16px 0 16px 20px;${type(16, 23, INK, "font-weight:600;word-break:break-word;")}">${esc(r.value || "")}</td></tr>`,
        )
        .join("\n"),
    )
  );
}

/** Space above a block: tighter inside a group, open between groups. */
function gap(b: EmailBlock, before: EmailBlock | undefined) {
  if (!before) return b.kind === "rows" ? 12 : 32;
  if (before.kind === "heading") return b.kind === "text" ? 8 : 20;
  if (b.kind === "text" && before.kind === "text") return 12;
  if (b.kind === "text") return 16;
  return b.kind === "rows" ? 16 : 32;
}

const row = (top: number, inner: string) =>
  `<tr><td style="padding:${top}px ${SIDE}px 0;">${inner}</td></tr>`;

/** Outlook ignores a link's padding: it takes the cell's mso-padding-alt. */
function button(label: string, url: string) {
  return table(
    `<tr><td align="center" bgcolor="${INK}" style="background-color:${INK};border-radius:16px;mso-padding-alt:17px 36px;">` +
      `<a href="${esc(url)}" target="_blank" style="display:block;padding:17px 36px;${type(17, 22, "#ffffff", "font-weight:600;text-align:center;text-decoration:none;")}">${esc(label)}</a>` +
      `</td></tr>`,
    'class="rp-button"',
  );
}

// Gmail puts a <u> before the message's own body, which is how these rules
// reach only Gmail. On iPhone its dark mode turns the card's white text dark;
// the two blend modes turn it back to white, and change nothing in light mode.
const GMAIL =
  "u + .rp-body .rp-g1{background:#000000;mix-blend-mode:screen;}" +
  "u + .rp-body .rp-g2{background:#000000;mix-blend-mode:difference;}" +
  "u + .rp-body .rp-card a{color:inherit!important;text-decoration:none!important;}";

export function brandEmail(o: {
  site: string;
  /** The line inbox apps show after the subject. */
  preheader: string;
  title: string;
  blocks: EmailBlock[];
  action?: { label: string; url: string };
  /** Small print under a line: what this email is, how to stop it. */
  footnote?: string;
  /** Optional link inside the footnote (e.g. unsubscribe). */
  footLink?: { label: string; url: string };
}) {
  const site = o.site.replace(/\/$/, "");
  const first = o.blocks[0];
  const stat = first?.kind === "stat" ? first : null;
  const rest = stat ? o.blocks.slice(1) : o.blocks;
  const small = `margin:0;${type(14, 21, MUTED)}`;
  const link = `color:${MUTED};text-decoration:underline;`;
  // With a number, the title introduces it; without one, the title is the headline.
  const card = stat
    ? `<h1 style="margin:0 0 36px;${type(20, 26, "#ffffff", "font-weight:600;letter-spacing:-0.3px;")}">${headline(o.title)}</h1>
${number(stat.value, "#ffffff")}
<p style="margin:10px 0 0;${type(17, 25, "#ffffff")}">${esc(stat.label)}</p>`
    : `<h1 style="margin:0;${type(36, 41, "#ffffff", "font-weight:600;letter-spacing:-1.2px;")}">${headline(o.title)}</h1>`;
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light only" />
<meta name="supported-color-schemes" content="light only" />
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no" />
<title>${esc(o.title)}</title>
<!--[if !mso]><!-->
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;600&amp;display=swap" rel="stylesheet" />
<!--<![endif]-->
<!--[if mso]><style>table,td,p,a,h1,h2{font-family:Arial,sans-serif!important;}</style><![endif]-->
<style>
:root{color-scheme:light only;}
a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;}
@media (max-width:480px){.rp-button{width:100%!important;}}
@media (max-width:359px){.rp-number{font-size:48px!important;line-height:52px!important;}}
@media (min-width:600px){.rp-card{padding-left:32px!important;padding-right:32px!important;}}
</style>
<style>${GMAIL}</style>
</head>
<body class="rp-body" style="margin:0;padding:0;background-color:#ffffff;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#ffffff;">${esc(o.preheader)}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background-color:#ffffff;"><tr><td align="center">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;text-align:left;">
<tr><td style="padding:16px ${SIDE - 12}px 8px;">${table(
    `<tr><td bgcolor="#ffffff" style="background-color:#ffffff;background-image:linear-gradient(#ffffff,#ffffff);border-radius:12px;padding:12px;"><img src="${esc(site)}/brand/rideperks-logo-color.png" width="140" height="25" alt="RidePerks" style="display:block;width:140px;height:25px;border:0;${type(20, 25, INK, "font-weight:600;")}" /></td></tr>`,
    "",
  )}</td></tr>
<tr><td style="padding:0 ${SIDE}px;">${table(
    `<tr><td class="rp-card" bgcolor="${BLUE}" style="background-color:${BLUE};background-image:${GLOW};border-radius:28px;padding:${stat ? 26 : 88}px 24px 30px;"><div class="rp-g1"><div class="rp-g2">
${card}
</div></div></td></tr>`,
  )}</td></tr>
${rest.map((b, i) => row(gap(b, rest[i - 1]), block(b))).join("\n")}
${o.action ? row(rest.length ? 28 : 24, button(o.action.label, o.action.url)) : ""}
<tr><td style="padding:44px ${SIDE}px 40px;">${table(
    `<tr><td style="border-top:1px solid ${LINE};padding:20px 0 0;">
${
  o.footnote || o.footLink
    ? `<p style="${small}padding:0 0 12px;">${o.footnote ? esc(o.footnote) : ""}${
        o.footLink
          ? ` <a href="${esc(o.footLink.url)}" target="_blank" style="${link}white-space:nowrap;">${esc(o.footLink.label)}</a>`
          : ""
      }</p>`
    : ""
}
<p style="${small}">RidePerks, Panamá · <a href="${esc(site)}" target="_blank" style="${link}">${esc(site.replace(/^https?:\/\/(www\.)?/, ""))}</a></p>
</td></tr>`,
  )}</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>
`;
}
