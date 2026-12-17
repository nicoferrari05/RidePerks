import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { brandEmail } from "@/lib/email-layout";
import { isDeletedEmail } from "@/lib/deleted-email";

// Transactional email through Resend's HTTP API. Without RESEND_API_KEY and
// EMAIL_FROM this is a no-op: callers never fail because mail isn't set up.
export async function sendEmail(to: string, subject: string, text: string, html?: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from || isDeletedEmail(to)) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to, subject, text, ...(html ? { html } : {}) }),
      signal: AbortSignal.timeout(10000),
    });
    return response.ok;
  } catch {
    return false;
  }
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
  emails = emails.filter((e) => !isDeletedEmail(e.to));
  if (!key || !from || !emails.length || emails.length > 100) return false;
  try {
    const response = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(emails.map((e) => ({ from, ...e }))),
      signal: AbortSignal.timeout(20000),
    });
    return response.ok;
  } catch {
    return false;
  }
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
      title: "Recibimos tu pago.",
      blocks: [
        { kind: "stat", value: amount, label: "Membresía activa hasta el " + until },
        { kind: "rows", rows: [{ label: "Referencia", value: orderId }] },
        { kind: "text", text: "La renovación es manual: no hacemos cargos automáticos." },
      ],
      action: { label: "Ver mi membresía", url },
    }),
  );
}

export async function notifyMembershipExpiring(
  driverId: string,
  validUntil: string,
) {
  const to = await emailForUser(driverId);
  if (!to) return false;
  const until = dateFormat.format(new Date(validUntil));
  const url = site() + "/driver/membership";
  return sendEmail(
    to,
    "Tu membresía RidePerks vence pronto",
    "Tu membresía vence el " + until +
      ".\n\nSi renuevas antes, el mes nuevo se suma al tiempo que te queda: " + url,
    brandEmail({
      site: site(),
      preheader: "Renueva antes y el mes nuevo se suma al tiempo que te queda.",
      title: "Tu membresía vence el " + until + ".",
      blocks: [
        {
          kind: "text",
          text: "Si renuevas antes, el mes nuevo se suma al tiempo que te queda: no pierdes ningún día.",
        },
      ],
      action: { label: "Renovar mi membresía", url },
    }),
  );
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
