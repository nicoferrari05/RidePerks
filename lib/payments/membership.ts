import "server-only";
import { createHash, randomBytes } from "node:crypto";
import * as Sentry from "@sentry/nextjs";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { rateLimit } from "@/lib/platform/data";
import { AppError } from "@/lib/platform/app-api";
import { dateLabel } from "@/lib/platform/types";
import type { Profile } from "@/lib/platform/types";
import { createYappyPayment, yappyConfig, YappyRefused, YappyUnavailable } from "./yappy";
import { parsePlan, type PlanId } from "./yappy-protocol";

// The membership rules, shared by the web (/driver/membership,
// /api/payments/yappy) and the phone app (/api/app/driver/membership*).
// Starting a payment asks Yappy to send the request to the driver's Yappy
// app; only the signed IPN marks it paid (see YAPPY.md).

export type AccessState = {
  status: string;
  lifetime: boolean;
  has_access?: boolean;
  valid_until?: string | null;
};

/** What Membresía shows before the checkout: access, free period, receipts. */
export async function membershipPage(profile: Profile) {
  const db = getSupabaseAdmin();
  const [setting, access, receipts] = await Promise.all([
    db.from("rp_settings").select("value").eq("key", "free_access").single(),
    db.rpc("rp_access_state", { p_driver: profile.id }),
    db
      .from("rp_payment_orders")
      .select("id,paid_at,amount_cents,plan")
      .eq("driver_id", profile.id)
      .eq("status", "paid")
      .order("paid_at", { ascending: false })
      .limit(24),
  ]);
  if (setting.error) throw new Error("No pudimos consultar el acceso.");
  if (access.error) throw new Error("No pudimos consultar tu membresía.");
  const last = receipts.data?.[0] as { plan?: string } | undefined;
  return {
    state: access.data as AccessState,
    /** The plan of the last payment: renewing starts with it ready (#11). */
    lastPlan: last?.plan === "annual" ? ("annual" as const) : last ? ("monthly" as const) : null,
    free: setting.data.value === true,
    verified: profile.status === "verified",
    receipts: (receipts.data || []) as {
      id: string;
      paid_at: string | null;
      amount_cents?: number;
    }[],
    paymentsEnabled: Boolean(yappyConfig()),
    /** When this was read, to compare the dates above with. */
    readAt: Date.now(),
  };
}

/** Current validity and the last orders, polled while a payment is pending. */
export async function paymentSummary(profile: Profile) {
  const db = getSupabaseAdmin();
  const [membership, orders, access] = await Promise.all([
    db
      .from("rp_memberships")
      .select("valid_until")
      .eq("driver_id", profile.id)
      .maybeSingle(),
    db
      .from("rp_payment_orders")
      .select("id,status,created_at,paid_at,amount_cents,plan")
      .eq("driver_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(12),
    db.rpc("rp_access_state", { p_driver: profile.id }),
  ]);
  if (membership.error || orders.error || access.error)
    throw new AppError("No pudimos consultar tu membresía.", 503);
  return {
    validUntil: (access.data?.valid_until as string | null) || null,
    orders: orders.data as {
      id: string;
      status: string;
      created_at: string;
      paid_at: string | null;
      amount_cents: number;
      plan?: PlanId;
    }[],
    access: access.data as AccessState,
  };
}

/**
 * Creates the order and the Yappy payment request. Same checks for both
 * entrances: verified driver, payments switched on, a plan, consent and an
 * 8-digit Yappy number starting with 6.
 */
export async function startPayment(
  profile: Profile,
  body: Record<string, unknown>,
) {
  if (profile.role !== "driver")
    throw new AppError("Inicia sesión como conductor.", 401);
  if (profile.status !== "verified")
    throw new AppError("Verifica tu perfil antes de pagar.", 403);
  const config = yappyConfig();
  if (!config) throw new AppError("El pago aún no está habilitado.", 503);
  // A client that sends no plan only ever offered the monthly one.
  const plan = body.plan === undefined ? "monthly" : parsePlan(body.plan);
  if (!plan) throw new AppError("Elige un plan.", 400);
  if (body.accepted !== true)
    throw new AppError("Acepta el precio y las condiciones del pago.", 400);
  const phone = String(body.phone || "")
    .replace(/[ ()-]/g, "")
    .replace(/^\+?507/, "");
  if (!/^6\d{7}$/.test(phone))
    throw new AppError("Escribe tu número de Yappy de 8 dígitos.", 400);
  const db = getSupabaseAdmin(),
    orderId = randomBytes(7).toString("hex");
  try {
    await rateLimit("payment:" + profile.id, 5, 600);
    // Each try sends a payment request to that number's Yappy, whoever it
    // belongs to: nobody should be able to use us to bother strangers. The
    // number is kept only as a hash, and only for the day.
    try {
      await rateLimit("payment-day:" + profile.id, 12, 86400);
      await rateLimit("payment-to:" + createHash("sha256").update(phone).digest("hex"), 6, 86400);
    } catch {
      throw new AppError(
        "Llegaste al máximo de intentos de pago por hoy. Intenta mañana o escríbenos a soporte.",
        429,
      );
    }
    const order = await db.rpc("rp_create_payment", {
      p_driver: profile.id,
      p_order: orderId,
      p_domain: config.domain,
      p_plan: plan,
    });
    if (order.error)
      throw new AppError(
        order.error.code === "P0001"
          ? order.error.message
          : "No pudimos preparar el pago.",
        409,
      );
    // Never retry this external request automatically: a timeout may still create a payable order.
    const payment = await createYappyPayment(orderId, phone, plan);
    const saved = await db
      .from("rp_payment_orders")
      .update({ transaction_id: payment.transactionId })
      .eq("id", orderId);
    if (saved.error)
      throw new Error(
        "No pudimos guardar la referencia. Revisa tu membresía antes de intentar otro pago.",
      );
    return { orderId, ...payment };
  } catch (e) {
    if (e instanceof AppError) throw e;
    // Yappy said no: close the order now, so it doesn't block the next try
    // for 10 minutes or sit "pending" in Tus pagos for a day (TestFlight,
    // December 2026: a number without Yappy left the screen stuck). A late
    // confirmation would still apply (rp_apply_payment only skips "paid").
    const close = () =>
      db
        .from("rp_payment_orders")
        .update({ status: "rejected" })
        .eq("id", orderId)
        .eq("status", "pending");
    if (e instanceof YappyRefused) {
      await close();
      throw new AppError(
        "Yappy no aceptó el pago. Revisa que ese número tenga Yappy e intenta de nuevo.",
        422,
      );
    }
    // Yappy didn't answer, or its answer couldn't be saved: the driver sees
    // the message below, and the team finds out here.
    console.error("[yappy] payment not started", e instanceof Error ? e.message : e);
    Sentry.captureException(e, { tags: { area: "payments", problem: "not-started" }, extra: { order: orderId } });
    if (e instanceof YappyUnavailable) {
      await close();
      throw new AppError(
        "Yappy no responde en este momento. No se hizo ningún cobro: intenta de nuevo en unos minutos.",
        503,
      );
    }
    throw new AppError(
      "No pudimos completar la conexión. Si confirmaste en Yappy, revisa tu membresía. Espera 10 minutos antes de intentar otro pago.",
      503,
    );
  }
}

/**
 * The driver gives up on a payment still waiting for Yappy, so they can
 * start another one right away. If Yappy confirms it later anyway, the
 * payment still applies (rp_apply_payment only skips orders already paid).
 */
export async function cancelPendingPayment(profile: Profile) {
  if (profile.role !== "driver")
    throw new AppError("Inicia sesión como conductor.", 401);
  const { error } = await getSupabaseAdmin()
    .from("rp_payment_orders")
    .update({ status: "cancelled" })
    .eq("driver_id", profile.id)
    .eq("status", "pending");
  if (error) throw new AppError("No pudimos cancelar el pago.", 503);
}

/** A paid order as a receipt; null when it isn't this driver's or not paid. */
export async function receiptData(profile: Profile, id: string) {
  if (!/^[a-zA-Z0-9]{1,15}$/.test(id)) return null;
  const { data: o, error } = await getSupabaseAdmin()
    .from("rp_payment_orders")
    .select("id,amount_cents,plan,paid_at,period_start,period_end,transaction_id")
    .eq("id", id)
    .eq("driver_id", profile.id)
    .eq("status", "paid")
    .maybeSingle();
  if (error) throw new Error("No pudimos cargar el recibo.");
  return o as {
    id: string;
    amount_cents: number;
    plan: PlanId | null;
    paid_at: string | null;
    period_start: string | null;
    period_end: string | null;
    transaction_id: string | null;
  } | null;
}

/** The receipt's rows, in the web's order and wording. */
export function receiptRows(
  o: NonNullable<Awaited<ReturnType<typeof receiptData>>>,
  name: string,
  email: string | null,
): [string, string][] {
  return [
    ["Referencia", o.id],
    ...(o.transaction_id
      ? [["Transacción Yappy", o.transaction_id] as [string, string]]
      : []),
    ["Fecha de pago", o.paid_at ? dateLabel(o.paid_at) : "—"],
    ["Método", "Yappy"],
    ["Cliente", name || "Conductor RidePerks"],
    ...(email ? [["Correo", email] as [string, string]] : []),
    [
      "Período",
      o.period_start && o.period_end
        ? dateLabel(o.period_start) + " – " + dateLabel(o.period_end)
        : o.plan === "annual"
          ? "12 meses"
          : "1 mes",
    ],
  ];
}
