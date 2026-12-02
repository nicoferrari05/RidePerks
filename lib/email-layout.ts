// The branded HTML for RidePerks emails: the same look as the password
// recovery template (supabase/email-templates/recovery.html) — navy lockup,
// white card, the landing's navy pill button with the blue arrow circle, and
// the blue manifesto band. Every email also keeps a plain-text version.
// Solid colours only (several clients drop rgba). Brand values live here so a
// new brand book only touches this file. No server imports: tests use it.

const FONT = "'Plus Jakarta Sans','Helvetica Neue',Helvetica,Arial,sans-serif";
const INK = "#0b1220";
const MUTED = "#5d6474";
const LINE = "#e3e8f0";
const BLUE = "#0066cc";
const PALE = "#a9cdef";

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
  /** A big number with its label, like the app's savings card. */
  | { kind: "stat"; value: string; label: string }
  /** Short rows: label on the left, value on the right. */
  | { kind: "rows"; title?: string; rows: { label: string; value?: string }[] };

function block(b: EmailBlock) {
  if (b.kind === "text")
    return `<p style="margin:0 0 20px;font-family:${FONT};font-size:16px;line-height:1.6;color:${MUTED};">${esc(b.text)}</p>`;
  if (b.kind === "stat")
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;"><tr><td bgcolor="#eaf3fb" style="background-color:#eaf3fb;border-radius:22px;padding:22px 22px 20px;">
<p style="margin:0;font-family:${FONT};font-size:44px;line-height:1;font-weight:600;letter-spacing:-1.5px;color:${INK};">${esc(b.value)}</p>
<p style="margin:8px 0 0;font-family:${FONT};font-size:14px;line-height:1.5;color:${MUTED};">${esc(b.label)}</p>
</td></tr></table>`;
  const rows = b.rows
    .map(
      (r, i) => `<tr><td style="${i ? `border-top:1px solid ${LINE};` : ""}padding:12px 0;font-family:${FONT};font-size:15px;line-height:1.45;color:${INK};">${esc(r.label)}</td>
<td align="right" style="${i ? `border-top:1px solid ${LINE};` : ""}padding:12px 0 12px 16px;font-family:${FONT};font-size:15px;line-height:1.45;color:${MUTED};white-space:nowrap;">${esc(r.value || "")}</td></tr>`,
    )
    .join("");
  return `${b.title ? `<p style="margin:4px 0 4px;font-family:${FONT};font-size:13px;line-height:1.5;font-weight:600;letter-spacing:1px;text-transform:uppercase;color:${MUTED};">${esc(b.title)}</p>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;">${rows}</table>`;
}

function button(label: string, url: string) {
  const href = esc(url);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 28px;"><tr>
<td bgcolor="${INK}" style="background-color:${INK};border-radius:999px;padding:6px 6px 6px 24px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:16px;"><a href="${href}" target="_blank" style="display:inline-block;font-family:${FONT};font-size:15px;line-height:40px;font-weight:600;color:#ffffff;text-decoration:none;">${esc(label)}</a></td>
<td width="40" height="40" align="center" valign="middle" bgcolor="${BLUE}" style="width:40px;height:40px;background-color:${BLUE};border-radius:999px;"><a href="${href}" target="_blank" style="display:block;width:40px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:18px;line-height:40px;font-weight:700;color:#ffffff;text-decoration:none;text-align:center;">&#8599;&#xFE0E;</a></td>
</tr></table></td></tr></table>`;
}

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
  const year = new Date().getFullYear();
  const foot =
    o.footnote || o.footLink
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid ${LINE};padding-top:20px;">
<p style="margin:0;font-family:${FONT};font-size:13px;line-height:1.6;color:${MUTED};">${o.footnote ? esc(o.footnote) + " " : ""}${
          o.footLink
            ? `<a href="${esc(o.footLink.url)}" target="_blank" style="color:${BLUE};font-weight:600;text-decoration:underline;">${esc(o.footLink.label)}</a>`
            : ""
        }</p></td></tr></table>`
      : "";
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light only" /><meta name="supported-color-schemes" content="light only" />
<title>${esc(o.title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
</head>
<body style="margin:0;padding:0;background-color:#f3f5f9;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f3f5f9;">${esc(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f3f5f9" style="background-color:#f3f5f9;"><tr><td align="center" style="padding:28px 16px 40px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:540px;">
<tr><td style="padding:4px 4px 24px;"><img src="${esc(site)}/brand/rideperks-lockup-navy.png" width="130" height="26" alt="RidePerks" style="display:block;width:130px;height:auto;border:0;" /></td></tr>
<tr><td bgcolor="#ffffff" style="background-color:#ffffff;border:1px solid ${LINE};border-radius:28px;padding:40px 28px 32px;">
<h1 style="margin:0 0 16px;font-family:${FONT};font-size:34px;line-height:1.08;font-weight:600;letter-spacing:-1.2px;color:${INK};">${esc(o.title)}</h1>
${o.blocks.map(block).join("\n")}
${o.action ? button(o.action.label, o.action.url) : ""}
${foot}
</td></tr>
<tr><td height="12" style="height:12px;line-height:12px;font-size:0;">&nbsp;</td></tr>
<tr><td bgcolor="${BLUE}" style="background-color:${BLUE};border-radius:28px;padding:36px 28px 24px;">
<p style="margin:0 0 28px;font-family:${FONT};font-size:26px;line-height:1.15;font-weight:600;letter-spacing:-0.8px;color:#ffffff;"><span style="color:${PALE};">Tú manejas para ganar más.</span><br />Nosotros te ayudamos a gastar menos.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid #2f84d6;padding-top:18px;font-family:${FONT};font-size:11px;line-height:1.6;letter-spacing:1.5px;font-weight:600;color:${PALE};">© ${year} RIDEPERKS · PANAMÁ · <a href="${esc(site)}" target="_blank" style="color:${PALE};text-decoration:underline;">${esc(site.replace(/^https?:\/\/(www\.)?/, "").toUpperCase())}</a></td></tr></table>
</td></tr>
</table></td></tr></table>
</body></html>`;
}
