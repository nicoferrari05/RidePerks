import type { SetupStep } from "@/components/ui/setup-progress";
import type { Profile, Redemption } from "./types";

// Small rules the driver screens apply, shared by the web views and the
// phone app's API so both show the same steps and the same rating window.

/** Setup steps for a driver account, in the order they unlock each other. */
export function driverSetupSteps({
  profile: p,
  hasAccess,
  verificationPending,
  hasUsedBenefit,
}: {
  profile: Profile;
  hasAccess: boolean;
  verificationPending: boolean;
  hasUsedBenefit: boolean;
}): SetupStep[] {
  const verified = p.status === "verified";
  return [
    { label: "Crea tu cuenta", completed: true },
    {
      label: "Completa tu perfil",
      completed: Boolean(p.phone && p.platform),
      href: "/driver/profile/edit",
      action: "Completar perfil",
    },
    {
      label: "Verifica tu perfil de conductor",
      completed: verified,
      note: verified
        ? undefined
        : verificationPending
          ? "En revisión: te avisamos al aprobarla"
          : p.status === "rejected"
            ? "Necesitamos otra captura"
            : "Sube una captura de tu app",
      href: verificationPending ? undefined : "/driver/verify",
      action: "Verificar ahora",
    },
    {
      label: "Activa tu membresía",
      completed: hasAccess,
      note: hasAccess ? undefined : "$15 al mes o $150 al año, con Yappy",
      // pagar=1: the app opens the pay sheet at once (the web's checkout is
      // already on the page).
      href: verified ? "/driver/membership?pagar=1" : undefined,
      action: "Elegir plan",
    },
    {
      label: "Usa tu primer beneficio",
      completed: hasUsedBenefit,
      note: hasUsedBenefit ? undefined : "Muestra tu código en un comercio",
      href: verified && hasAccess ? "/driver/benefits" : undefined,
      action: "Ver beneficios",
    },
  ];
}

/** The days a renewal can be paid before the membership ends (as Membresía). */
export const RENEW_WINDOW_DAYS = 7;

export type MembershipNotice = {
  kind: "expiring" | "expired";
  title: string;
  body: string;
  action: string;
  href: string;
};

const PANAMA_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Panama" });
const PANAMA_LABEL = new Intl.DateTimeFormat("es-PA", {
  day: "numeric",
  month: "long",
  timeZone: "America/Panama",
});
/** Whole calendar days in Panama from `now` to `then` (0 = today). */
function panamaDays(now: Date, then: Date) {
  const day = (d: Date) => Date.parse(PANAMA_DAY.format(d) + "T00:00:00Z");
  return Math.round((day(then) - day(now)) / 86400000);
}

/**
 * Inicio's membership card (December 18, 2026, the user's request: paying
 * must be easy): shown only when a paid membership ends within the renewal
 * window or has already ended; never for a lifetime, free or blocked
 * account, nor before the driver is verified. Its button opens the pay
 * sheet directly. A driver who never paid sees the setup step instead.
 */
export function membershipNotice(
  state: { status: string; lifetime: boolean; free?: boolean; has_access?: boolean; valid_until?: string | null },
  verified: boolean,
  now = new Date(),
): MembershipNotice | null {
  if (!verified || state.status !== "enabled" || state.lifetime || state.free || !state.valid_until) return null;
  const until = new Date(state.valid_until);
  const href = "/driver/membership?pagar=1";
  const label = PANAMA_LABEL.format(until);
  if (until.getTime() <= now.getTime())
    return {
      kind: "expired",
      title: "Tu membresía venció el " + label,
      body: "Renuévala para volver a usar tus descuentos.",
      action: "Renovar con Yappy",
      href,
    };
  // The same window Membresía opens the checkout in (renew_open), to the
  // millisecond, so the card's button always finds the pay sheet.
  if (until.getTime() - now.getTime() >= RENEW_WINDOW_DAYS * 86400000) return null;
  const days = panamaDays(now, until);
  return {
    kind: "expiring",
    title:
      days <= 0
        ? "Tu membresía vence hoy"
        : days === 1
          ? "Tu membresía vence mañana"
          : "Tu membresía vence el " + label,
    body: "Renueva y sigue usando tus descuentos. El tiempo nuevo se suma al que te queda.",
    action: "Renovar con Yappy",
    href,
  };
}

/** A percentage use with no amount yet, still within the 30 days the
 * driver has to write what they paid (rp_driver_set_paid). */
export function needsPaid(r: Redemption, now: number) {
  return (
    r.savings_percent != null &&
    r.savings_amount == null &&
    r.purchase_amount == null &&
    now - new Date(r.redeemed_at).getTime() < 30 * 86400000
  );
}

/** Uses from the last 30 days can be rated once. */
export function canRate(r: Redemption, now: number) {
  return (
    r.rated === false &&
    now - new Date(r.redeemed_at).getTime() < 30 * 86400000
  );
}
