import {
  appOptions,
  appRoute,
  panamaDate,
  requireAppProfile,
} from "@/lib/platform/app-api";
import { membershipPage, paymentSummary } from "@/lib/payments/membership";
import { APP_PAYMENTS } from "@/lib/payments/app-payments";
import { getMonthlySavings } from "@/lib/platform/data";
import { panamaDays } from "@/lib/platform/driver-rules";

// Membresía: what /driver/membership and its Yappy checkout show, in one
// call (the app polls it every few seconds while a payment is pending).
const ORDER_LABELS: Record<string, string> = {
  pending: "Pendiente de confirmación",
  paid: "Pagado",
  rejected: "Rechazado",
  cancelled: "Cancelado",
  expired: "Vencido",
};

export const GET = appRoute(async () => {
  const p = await requireAppProfile("driver");
  const [page, summary] = await Promise.all([
    membershipPage(p),
    paymentSummary(p),
  ]);
  const now = Date.now();
  const latest = summary.orders[0];
  const until =
    summary.validUntil && new Date(summary.validUntil).getTime() > now ? new Date(summary.validUntil) : null;
  const active = page.state.status === "enabled" && (page.state.lifetime || page.free || Boolean(until));
  // The card's own facts (December 22, 2026; older apps ignore them). What
  // they saved this month never stops the screen: without it, no figure.
  const month = active ? await getMonthlySavings(p.id).catch(() => null) : null;
  return {
    card: {
      active,
      until: until ? panamaDate(until.toISOString(), { day: "numeric", month: "short", year: "numeric" }) : null,
      // Paid before and it ran out: "Vencida", not "Sin activar".
      ended:
        !active && page.state.status === "enabled" && summary.validUntil
          ? panamaDate(summary.validUntil, { day: "numeric", month: "short", year: "numeric" })
          : null,
      days_left: until ? panamaDays(new Date(now), until) : null,
      month_saved: month?.total ?? null,
    },
    state: { status: page.state.status, lifetime: page.state.lifetime },
    free: page.free,
    verified: page.verified,
    payments_enabled: page.paymentsEnabled,
    // Plan B for the App Store (#45): whether each app may offer the payment.
    pay_in_app: APP_PAYMENTS,
    // Renewing starts on the plan paid last time (#11); older apps ignore it.
    last_plan: page.lastPlan,
    phone: (p.phone || "").replace(/^\+?507/, "").replace(/\D/g, ""),
    valid_until_label:
      summary.validUntil && new Date(summary.validUntil).getTime() > now
        ? panamaDate(summary.validUntil, {
            day: "numeric",
            month: "long",
            year: "numeric",
          })
        : null,
    // Renewal opens in the last seven days, as on the web.
    renew_open:
      !summary.validUntil ||
      new Date(summary.validUntil).getTime() < now + 7 * 86400000,
    /** While it isn't open yet: the day it will be. */
    renew_from: until
      ? panamaDate(new Date(until.getTime() - 7 * 86400000).toISOString(), { day: "numeric", month: "long" })
      : null,
    pending:
      latest?.status === "pending" &&
      now - new Date(latest.created_at).getTime() < 600000,
    orders: summary.orders.map((o) => ({
      id: o.id,
      status: o.status,
      title:
        "$" +
        (o.amount_cents / 100).toFixed(2) +
        " · " +
        (o.plan === "annual" ? "Anual · " : "") +
        // Past the 10 minutes Yappy gives, a pending order no longer
        // blocks a new payment: say so instead of "Pendiente".
        (o.status === "pending" &&
        now - new Date(o.created_at).getTime() >= 600000
          ? "Sin confirmar"
          : ORDER_LABELS[o.status] || o.status),
      detail: panamaDate(o.created_at, {}) + " · Ref. " + o.id,
    })),
    receipts: page.receipts.map((r) => ({
      id: r.id,
      title: "Pago de $" + ((r.amount_cents ?? 1500) / 100).toFixed(2),
      date: r.paid_at
        ? panamaDate(r.paid_at, { day: "numeric", month: "short", year: "numeric" })
        : r.id,
    })),
  };
});

export const OPTIONS = appOptions;
