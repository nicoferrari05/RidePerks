import "server-only";
import { after } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { sendEmail } from "@/lib/email";
import { brandEmail } from "@/lib/email-layout";

// Yappy's notice is the only thing that turns a payment into a membership.
// When it couldn't be applied nobody knew: the driver had paid, the order
// expired a day later, and it looked like nobody had tried (December 22, 2026).

export type NoticeProblem =
  /** The signature or the domain didn't match what this server expects. */
  | "unverified"
  /** Yappy's key or domain is missing from the server's variables. */
  | "unconfigured"
  /** The notice was good and the database didn't take it. */
  | "not-applied"
  /** Yappy signed a payment for an order that doesn't exist here. */
  | "unknown-order";

const REASON: Record<NoticeProblem, string> = {
  unverified: "La firma del aviso no coincide con la clave o el dominio configurados.",
  unconfigured: "Falta la clave o el dominio de Yappy en el servidor.",
  "not-applied": "La base de datos no respondió o rechazó el cambio.",
  "unknown-order": "Esa orden no existe en RidePerks.",
};

/** True while there is room to send; also when the database can't say. */
async function mayEmail(orderId: string) {
  const { data, error } = await getSupabaseAdmin().rpc("rp_rate_limit", {
    p_key: "payment-alert:" + orderId,
    p_limit: 1,
    p_seconds: 6 * 3600,
  });
  return error ? true : Boolean(data);
}

/**
 * Tells the team that a payment Yappy reports as done didn't become a
 * membership. Runs after the answer to Yappy; never throws.
 *
 * `signed` is whether the notice proved to come from Yappy. Without it anyone
 * could have sent it, so it only counts if it names an order that is really
 * waiting: those numbers are random and only Yappy and the driver see them.
 */
export function reportNotice(problem: NoticeProblem, orderId: string, signed: boolean, detail?: string) {
  after(async () => {
    try {
      if (!/^[a-zA-Z0-9]{1,15}$/.test(orderId)) return;
      if (!signed) {
        const order = await getSupabaseAdmin()
          .from("rp_payment_orders")
          .select("status")
          .eq("id", orderId)
          .maybeSingle();
        // Can't tell a real one from a made-up one: a record, not an email.
        if (order.error) return capture(problem, orderId, order.error.message);
        if (!order.data || order.data.status === "paid") return;
      }
      capture(problem, orderId, detail);
      if (await mayEmail(orderId)) await email(problem, orderId, signed);
    } catch (e) {
      console.error("[yappy]", e instanceof Error ? e.message : e);
    } finally {
      // The answer already left, and with it Sentry's own chance to send.
      await Sentry.flush(2000).catch(() => false);
    }
  });
}

function capture(problem: NoticeProblem, orderId: string, detail?: string) {
  console.error("[yappy] notice not applied:", problem, orderId, detail ?? "");
  Sentry.captureException(new Error("Yappy notice not applied: " + problem), {
    level: "error",
    tags: { area: "payments", problem },
    extra: { order: orderId, detail },
  });
}

async function email(problem: NoticeProblem, orderId: string, signed: boolean) {
  const to = process.env.SUPPORT_EMAIL;
  if (!to) return;
  const site = process.env.SITE_URL || "https://rideperks.app";
  const text =
    (signed
      ? "Yappy avisó que la orden " + orderId + " se pagó, pero no pudimos activar la membresía. "
      : "Llegó un aviso de pago de la orden " + orderId + " que no pudimos comprobar: puede no venir de Yappy. ") +
    REASON[problem];
  const advice = !signed
    ? "No acredites nada sin ver antes ese pago en Yappy Comercial."
    : problem === "unknown-order"
      ? "Busca ese pago en Yappy Comercial para saber de quién es."
      : "Confirma el pago en Yappy Comercial. Si el dinero entró, acredítalo en Pagos.";
  const url = site + "/admin/payments?q=" + orderId;
  await sendEmail(
    to,
    (signed ? "Un pago de Yappy no se activó" : "Aviso de pago sin comprobar") + " · RidePerks",
    text + "\n\n" + advice + "\n\n" + url,
    brandEmail({
      site,
      preheader: signed
        ? "Un conductor pudo haber pagado sin recibir su membresía."
        : "Compruébalo en Yappy Comercial antes de hacer nada.",
      title: signed ? "Un pago no se activó." : "Un aviso sin comprobar.",
      blocks: [
        { kind: "text", text },
        { kind: "text", text: advice },
      ],
      action: { label: "Ver pagos", url },
    }),
  );
}
