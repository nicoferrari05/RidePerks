// The branded HTML for every RidePerks email (rebuilt December 23, 2026 to look
// like the app's "¡Tu primer ahorro!" screen): the start-up waves with the
// white logo, the headline and its big number in the middle; under them soft
// boxes, one button and quiet small print. Every email also keeps a plain-text
// version. Brand values live here, so a new brand book only touches this file.
// No server imports: tests use it.
//
// What keeps it right in every mail app:
//  * Tables and inline styles do all the work. The <style> tags only add
//    polish; a client that drops them still shows the whole design.
//  * The logo is white and lives on the blue, so it reads the same in light
//    and dark. (On white it was black, and vanished when Gmail turned the
//    page dark.)
//  * The waves are a gradient, not a picture: Gmail drops the whole style of
//    a tag that carries url(), and a blocked picture would leave a hole.
//  * Outlook for Windows ignores gradients and round corners: it gets the
//    solid blue, square corners and Arial.
//  * Dark mode: Apple Mail takes the app's own dark colours (DARK below).
//    Gmail ignores them and repaints by itself: see GMAIL below.

const FONT = "Geist,'Helvetica Neue',Helvetica,Arial,sans-serif";
const INK = "#0b1220";
const MUTED = "#5d6474";
const LINE = "#dfe4ec";
const BOX = "#f3f5f9";
const BLUE = "#0066cc";
const PALE = "#8dc3e8";
/** White, a little softer: the lines around the big number. */
const SOFT = "#e6f0fb";
// The start-up waves (artifacts/share-assets.py) as rings around the bottom
// left corner: each one brightens towards its edge and stops there.
const WAVES =
  "radial-gradient(circle farthest-corner at 0% 112%,#00469a 14%,#054ca0 22.8%,#1258ab 28.7%,#1e62b3 31.6%,#276ab8 33.5%," +
  "#014fac 33.6%,#065abb 42.3%,#1467c7 48.2%,#1f70cd 51.1%,#2876d1 53.1%," +
  "#025ec9 53.2%,#0866d2 61.9%,#1770d6 67.8%,#2377d9 70.7%,#2d7ddb 72.6%," +
  "#0866d5 72.7%,#116dda 81.4%,#2076de 87.3%,#2c7de1 90.2%,#3583e2 92.2%,#116ddd 92.3%)";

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
  /** A big number with its label. First in the email, it's the headline. */
  | { kind: "stat"; value: string; label: string }
  /** Short rows: label on the left, value on the right. */
  | { kind: "rows"; title?: string; rows: { label: string; value?: string }[] }
  /** Items on two lines: a name (any length) and what it belongs to. */
  | { kind: "list"; title?: string; items: { title: string; detail?: string }[] }
  /** Amounts side by side as bars; `share` is the bar's length, 0 to 1. */
  | { kind: "bars"; title?: string; bars: { label: string; value: string; share: number; soft?: boolean }[] };

const type = (size: number, line: number, color: string, extra = "") =>
  `font-family:${FONT};font-size:${size}px;line-height:${line}px;mso-line-height-rule:exactly;color:${color};${extra}`;

const table = (inner: string, attrs = 'width="100%"') =>
  `<table role="presentation" ${attrs} cellpadding="0" cellspacing="0" border="0">${inner}</table>`;

/** Escaped, and a short last word ("veces.", "2026.") never sits alone on a line. */
const headline = (text: string) =>
  esc(text.replace(/ (\S+) (\S+)$/, (all, a: string, b: string) => (a.length + b.length < 12 ? ` ${a}\u00a0${b}` : all)));

const heading = (text: string) =>
  `<h2 class="rp-ink" style="margin:0;${type(20, 27, INK, "font-weight:600;letter-spacing:-0.4px;")}">${headline(text)}</h2>`;

/** Long amounts get a smaller size, so they fit any phone. */
function numberSize(value: string) {
  if (value.length <= 7) return 80;
  if (value.length <= 9) return 62;
  return value.length <= 12 ? 46 : 34;
}

function number(value: string, color: string) {
  const size = numberSize(value);
  // .rp-number is for 320px phones.
  return `<p class="${size > 48 ? "rp-number" : ""}${color === INK ? " rp-ink" : ""}" style="margin:0;${type(size, size + 8, color, `font-weight:600;letter-spacing:-${(size / 24).toFixed(1)}px;`)}">${esc(value)}</p>`;
}

/** The app's soft grey box, where rows, lists and bars sit. */
const box = (inner: string) =>
  table(
    `<tr><td class="rp-box" bgcolor="${BOX}" style="background-color:${BOX};border-radius:24px;padding:20px;">${inner}</td></tr>`,
  );

function block(b: EmailBlock): string {
  if (b.kind === "text") return `<p class="rp-mute" style="margin:0;text-align:center;${type(17, 26, MUTED)}">${headline(b.text)}</p>`;
  if (b.kind === "stat")
    return `<div style="text-align:center;">${number(b.value, INK)}<p class="rp-mute" style="margin:4px 0 0;${type(17, 25, MUTED)}">${esc(b.label)}</p></div>`;
  const title = b.title ? `<div style="padding:0 0 ${b.kind === "bars" ? 20 : 6}px;">${heading(b.title)}</div>` : "";
  if (b.kind === "bars")
    return box(
      title +
        b.bars
          .map((bar, i) => {
            const width = Math.round(Math.min(Math.max(bar.share, 0.04), 1) * 100);
            const color = bar.soft ? PALE : BLUE;
            const top = i ? 18 : 0;
            return (
              table(
                `<tr><td class="rp-mute" style="padding:${top}px 0 8px;${type(16, 22, MUTED)}">${esc(bar.label)}</td>` +
                  `<td class="rp-ink" align="right" style="padding:${top}px 0 8px 16px;${type(16, 22, INK, "font-weight:600;white-space:nowrap;")}">${esc(bar.value)}</td></tr>`,
              ) +
              table(
                `<tr><td${bar.soft ? "" : ' class="rp-bar"'} width="${width}%" height="10" bgcolor="${color}" style="width:${width}%;height:10px;background-color:${color};border-radius:5px;font-size:0;line-height:10px;">&nbsp;</td>` +
                  (width < 100 ? `<td style="font-size:0;line-height:10px;">&nbsp;</td>` : "") +
                  `</tr>`,
              )
            );
          })
          .join("\n"),
    );
  const count = b.kind === "list" ? b.items.length : b.rows.length;
  // The box already leaves 20 around: the first and last lines add little.
  const line = (i: number) =>
    `${i ? `border-top:1px solid ${LINE};` : ""}padding:${i ? 14 : title ? 8 : 0}px 0 ${i < count - 1 ? 14 : 0}px`;
  const cls = (i: number, name = "") => `class="${[name, i ? "rp-line" : ""].filter(Boolean).join(" ")}"`;
  if (b.kind === "list")
    return box(
      title +
        table(
          b.items
            .map(
              (item, i) =>
                `<tr><td ${cls(i)} style="${line(i)};"><p class="rp-ink" style="margin:0;${type(17, 24, INK, "font-weight:600;")}">${esc(item.title)}</p>` +
                (item.detail ? `<p class="rp-mute" style="margin:1px 0 0;${type(15, 22, MUTED)}">${esc(item.detail)}</p>` : "") +
                `</td></tr>`,
            )
            .join("\n"),
        ),
    );
  return box(
    title +
      table(
        b.rows
          .map(
            (r, i) =>
              `<tr><td ${cls(i, "rp-mute")} valign="top" style="${line(i)};${type(16, 23, MUTED, r.label.length <= 20 ? "white-space:nowrap;" : "")}">${esc(r.label)}</td>` +
              `<td ${cls(i, "rp-ink")} valign="top" align="right" style="${line(i)} 20px;${type(16, 23, INK, "font-weight:600;word-break:break-word;")}">${esc(r.value || "")}</td></tr>`,
          )
          .join("\n"),
      ),
  );
}

/** Space above a block: boxes sit close together, text breathes. */
function gap(b: EmailBlock, before: EmailBlock | undefined) {
  if (!before) return b.kind === "text" ? 32 : SIDE;
  if (b.kind === "text") return before.kind === "text" ? 12 : 24;
  return before.kind === "text" ? 24 : 12;
}

const row = (top: number, inner: string) =>
  `<tr><td style="padding:${top}px ${SIDE}px 0;">${inner}</td></tr>`;

/** Outlook ignores a link's padding: it takes the cell's mso-padding-alt. */
function button(label: string, url: string) {
  return table(
    `<tr><td class="rp-button" align="center" bgcolor="${INK}" style="background-color:${INK};border-radius:28px;mso-padding-alt:17px 36px;">` +
      `<a class="rp-button-text" href="${esc(url)}" target="_blank" style="display:block;padding:17px 24px;${type(17, 22, "#ffffff", "font-weight:600;text-align:center;text-decoration:none;")}">${esc(label)}</a>` +
      `</td></tr>`,
  );
}

// Apple Mail's dark mode, with the app's own dark colours (theme/tokens.ts).
const DARK =
  "@media (prefers-color-scheme:dark){" +
  ".rp-page{background-color:#0b1220!important;}" +
  ".rp-box{background-color:#161d2b!important;}" +
  ".rp-ink{color:#ffffff!important;}" +
  ".rp-mute,.rp-mute a{color:#a4abb8!important;}" +
  ".rp-line{border-color:#2a3242!important;}" +
  ".rp-bar{background-color:#3d8fe0!important;}" +
  ".rp-button{background-color:#ffffff!important;}" +
  ".rp-button-text{color:#0b1220!important;}" +
  "}";

// Gmail puts a <u> before the message's own body, which is how these rules
// reach only Gmail. On iPhone its dark mode turns the white text on the blue
// dark; the two blend modes turn it back, and change nothing in light mode.
const GMAIL =
  "u + .rp-body .rp-g1{background:#000000;mix-blend-mode:screen;}" +
  "u + .rp-body .rp-g2{background:#000000;mix-blend-mode:difference;}" +
  "u + .rp-body .rp-card a{color:inherit!important;text-decoration:none!important;}";

export function brandEmail(o: {
  site: string;
  /** The line inbox apps show after the subject. */
  preheader: string;
  /** Over the big number when there is one; alone, the headline itself. */
  title: string;
  blocks: EmailBlock[];
  action?: { label: string; url: string };
  /** Small print under a line: what this email is, how to stop it. */
  footnote?: string;
  /** Optional link inside the footnote (e.g. unsubscribe). */
  footLink?: { label: string; url: string };
}) {
  const site = o.site.replace(/\/$/, "");
  // Without www the site answers with a redirect: pictures go straight there.
  const pictures = site.replace(/^https:\/\/rideperks\.app$/, "https://www.rideperks.app");
  const first = o.blocks[0];
  const stat = first?.kind === "stat" ? first : null;
  const rest = stat ? o.blocks.slice(1) : o.blocks;
  const small = `margin:0;${type(13, 20, MUTED)}`;
  const link = `color:${MUTED};text-decoration:underline;`;
  const card = stat
    ? `<h1 style="margin:0 0 2px;${type(18, 25, SOFT, "font-weight:400;")}">${headline(o.title)}</h1>
${number(stat.value, "#ffffff")}
<p style="margin:4px 0 0;${type(18, 25, SOFT)}">${headline(stat.label)}</p>`
    : `<h1 style="margin:0;${type(34, 40, "#ffffff", "font-weight:600;letter-spacing:-1px;")}">${headline(o.title)}</h1>`;
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light dark" />
<meta name="supported-color-schemes" content="light dark" />
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no" />
<title>${esc(o.title)}</title>
<!--[if !mso]><!-->
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;600&amp;display=swap" rel="stylesheet" />
<!--<![endif]-->
<!--[if mso]><style>table,td,p,a,h1,h2{font-family:Arial,sans-serif!important;}</style><![endif]-->
<style>
:root{color-scheme:light dark;}
a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;}
@media (max-width:359px){.rp-number{font-size:58px!important;line-height:66px!important;}}
@media (min-width:600px){.rp-top{padding:24px 0 0!important;}.rp-card{border-radius:32px!important;}}
${DARK}
</style>
<style>${GMAIL}</style>
</head>
<body class="rp-body rp-page" style="margin:0;padding:0;background-color:#ffffff;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#ffffff;">${esc(o.preheader)}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>
<table role="presentation" class="rp-page" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background-color:#ffffff;"><tr><td align="center">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;text-align:left;">
<tr><td class="rp-top" style="padding:0;">${table(
    `<tr><td class="rp-card" align="center" bgcolor="${BLUE}" style="background-color:${BLUE};background-image:${WAVES};border-radius:0 0 32px 32px;padding:36px 24px ${stat ? 56 : 60}px;text-align:center;">
<img src="${esc(pictures)}/brand/rideperks-logo-white.png" width="140" height="25" alt="RidePerks" style="display:block;width:140px;height:25px;margin:0 auto;border:0;${type(20, 25, "#ffffff", "font-weight:600;")}" />
<div class="rp-g1"><div class="rp-g2" style="padding:${stat ? 52 : 56}px 0 0;">
${card}
</div></div></td></tr>`,
  )}</td></tr>
${rest.map((b, i) => row(gap(b, rest[i - 1]), block(b))).join("\n")}
${o.action ? row(rest.at(-1)?.kind === "text" ? 28 : 20, button(o.action.label, o.action.url)) : ""}
<tr><td align="center" style="padding:36px ${SIDE + 12}px 44px;text-align:center;">${
    o.footnote || o.footLink
      ? `<p class="rp-mute" style="${small}padding:0 0 10px;">${o.footnote ? esc(o.footnote) : ""}${
          o.footLink
            ? ` <a href="${esc(o.footLink.url)}" target="_blank" style="${link}white-space:nowrap;">${esc(o.footLink.label)}</a>`
            : ""
        }</p>`
      : ""
  }
<p class="rp-mute" style="${small}">RidePerks, Panamá · <a href="${esc(site)}" target="_blank" style="${link}">${esc(site.replace(/^https?:\/\/(www\.)?/, ""))}</a></p>
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>
`;
}
