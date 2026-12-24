import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { brandEmail } from "@/lib/email-layout";
import { isDeletedEmail, isDemoEmail } from "@/lib/deleted-email";

/** No one reads it: a deleted account's placeholder or a demo account. */
const unreachable = (email: string) => isDeletedEmail(email) || isDemoEmail(email);

// Transactional email through Resend's HTTP API. Without RESEND_API_KEY and
// EMAIL_FROM this is a no-op: callers never fail because mail isn't set up.
export async function sendEmail(to: string, subject: string, text: string, html?: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from || unreachable(to)) return false;
  return postWithRetry("https://api.resend.com/emails", key, { from, to, subject, text, ...(html ? { html } : {}) }, 10000);
}

/**
 * Resend allows a few requests a second per account: under load (many
 * payments confirmed at once) a send can get 429 Too Many Requests. Wait
 * what it asks (or a short backoff) and try again, up to three times,
 * instead of losing the email (December 18, 2026, load review).
 */
async function postWithRetry(url: string, key: string, body: unknown, timeout: number) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeout),
      });
      // Only a 429 is retried: Resend refused it, so nothing was sent. A
      // timeout or a 5xx may have been sent, and a retry could send twice.
      if (response.status !== 429) return response.ok;
      const wait = Number(response.headers.get("retry-after"));
      await new Promise((r) =>
        setTimeout(r, Number.isFinite(wait) && wait > 0 ? Math.min(wait, 5) * 1000 : 600 * (attempt + 1)),
      );
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Up to 100 emails in one call (Resend's batch API). Each one still counts
 * toward the plan's daily limit. False when mail isn't set up or it failed.
 */
export async function sendEmailBatch(
  emails: { to: string; subject: string; text: string; html?: string; headers?: Record<string, string> }[],
) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  emails = emails.filter((e) => !unreachable(e.to));
  if (!key || !from || !emails.length || emails.length > 100) return false;
  return postWithRetry(
    "https://api.resend.com/emails/batch",
    key,
    emails.map((e) => ({ from, ...e })),
    20000,
  );
}

export async function emailForUser(userId: string) {
  const { data } = await getSupabaseAdmin().auth.admin.getUserById(userId);
  const email = data.user?.email ?? null;
  return isDeletedEmail(email) ? null : email;
}

const dateFormat = new Intl.DateTimeFormat("es-PA", {
  dateStyle: "long",
  timeZone: "America/Panama",
});
const site = () => process.env.SITE_URL || "https://rideperks.app";

export async function notifyPaymentReceived(orderId: string) {
  const db = getSupabaseAdmin();
  const { data } = await db
    .from("rp_payment_orders")
    .select("driver_id,period_end,amount_cents")
    .eq("id", orderId)
    .maybeSingle();
  if (!data?.period_end) return;
  const to = await emailForUser(data.driver_id);
  if (!to) return;
  const amount = "$" + (data.amount_cents / 100).toFixed(2);
  const until = dateFormat.format(new Date(data.period_end));
  const url = site() + "/driver/membership";
  await sendEmail(
    to,
    "Recibimos tu pago · RidePerks",
    "Recibimos tu pago de " + amount + ".\n\nTu membresía está activa hasta el " + until +
      ".\nReferencia: " + orderId + "\n\nPuedes ver tu vigencia en " + url +
      ". La renovación es manual: no hacemos cargos automáticos.",
    brandEmail({
      site: site(),
      preheader: "Tu membresía está activa hasta el " + until + ".",
      title: "Recibimos tu pago",
      blocks: [
        // Non-breaking spaces: the date stays whole on its line.
        { kind: "stat", value: amount, label: "Membresía activa hasta el " + until.replaceAll(" ", "\u00a0") },
        { kind: "rows", rows: [{ label: "Referencia", value: orderId }] },
        { kind: "text", text: "La renovación es manual: no hacemos cargos automáticos." },
      ],
      action: { label: "Ver mi membresía", url },
    }),
  );
}

/** The renewal reminder, 2-3 days before a paid membership ends. */
export function membershipExpiringEmail(validUntil: string, body: string) {
  const until = dateFormat.format(new Date(validUntil));
  const url = site() + "/driver/membership";
  return {
    subject: "Tu membresía RidePerks vence pronto",
    text: "Tu membresía vence el " + until + ".\n\n" + body + "\n\n" + url,
    html: brandEmail({
      site: site(),
      preheader: "Renueva antes y el tiempo nuevo se suma al que te queda.",
      title: "Tu membresía vence el " + until + ".",
      blocks: [{ kind: "text", text: body }],
      action: { label: "Renovar mi membresía", url },
    }),
  };
}

/** The day after a paid membership ended (daily cron, December 18, 2026). */
export function membershipExpiredEmail(validUntil: string, body: string) {
  const until = dateFormat.format(new Date(validUntil));
  const url = site() + "/driver/membership";
  return {
    subject: "Tu membresía RidePerks venció",
    text: "Tu membresía venció el " + until + ".\n\n" + body + "\n\n" + url,
    html: brandEmail({
      site: site(),
      preheader: "Renuévala con Yappy y vuelve a usar tus descuentos.",
      title: "Tu membresía venció el " + until + ".",
      blocks: [{ kind: "text", text: body }],
      action: { label: "Renovar mi membresía", url },
    }),
  };
}

/** A week and a month after it ended (December 23, 2026), in the notice's own words. */
export function membershipLapsedEmail(notice: { title: string; body: string; href: string }) {
  const points = notice.href.startsWith("/driver/rewards");
  const url = site() + (points ? "/driver/rewards" : "/driver/membership");
  return {
    subject: notice.title,
    text: notice.title + "\n\n" + notice.body + "\n\n" + url + "\n\nPuedes dejar de recibir estos correos en Cuenta, en Resumen mensual por correo.",
    html: brandEmail({
      site: site(),
      preheader: notice.body,
      title: notice.title,
      blocks: [
        { kind: "text", text: notice.body },
        { kind: "text", text: "Puedes dejar de recibir estos correos en Cuenta, en Resumen mensual por correo." },
      ],
      action: { label: points ? "Canjear mis puntos" : "Renovar mi membresía", url },
    }),
  };
}

export async function notifyVerification(
  driverId: string,
  approved: boolean,
  notes: string,
) {
  const to = await emailForUser(driverId);
  if (!to) return;
  const url = site() + (approved ? "/driver/dashboard" : "/driver/verify");
  await sendEmail(
    to,
    approved
      ? "Tu cuenta RidePerks fue verificada"
      : "Necesitamos una nueva imagen para verificar tu cuenta",
    approved
      ? "Ya verificamos tu cuenta de conductor. Entra a " + url + " para ver tu membresía y tus beneficios."
      : "No pudimos aprobar tu verificación todavía.\n\n" +
          (notes ? notes + "\n\n" : "") +
          "Sube una nueva captura en " + url,
    brandEmail({
      site: site(),
      preheader: approved ? "Ya puedes usar RidePerks." : "Sube una nueva captura para terminar.",
      title: approved ? "Tu cuenta está verificada." : "Necesitamos una nueva imagen.",
      blocks: approved
        ? [{ kind: "text", text: "Ya verificamos tu cuenta de conductor. Entra para ver tu membresía y tus beneficios." }]
        : [
            { kind: "text", text: "No pudimos aprobar tu verificación todavía." },
            ...(notes ? [{ kind: "text" as const, text: notes }] : []),
          ],
      action: approved
        ? { label: "Entrar a RidePerks", url }
        : { label: "Subir otra captura", url },
    }),
  );
}
