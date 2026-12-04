// Seniority badges (#18, decided December 4, 2026: badge only, no extra
// benefits). Shown on Cuenta and on the benefit code, web and app. Pure
// rules here (unit-tested); the lookup is in tiers.ts.
//
// Months count paid membership already lived: every paid month (an annual
// payment is 12) minus the paid time still ahead. A lapse pauses the count,
// it never resets it. Free access, trials and courtesy grants don't count.

export const TIERS = [
  { id: "oro", name: "Oro", from: 12 },
  { id: "plata", name: "Plata", from: 6 },
  { id: "bronce", name: "Bronce", from: 0 },
] as const;
export type TierId = (typeof TIERS)[number]["id"];

export type Tier = {
  id: TierId;
  name: string;
  /** Paid months already lived. */
  months: number;
  /** The next badge and the months left to reach it; null at Oro. */
  next: { name: string; months: number } | null;
};

const MONTH_MS = 30.44 * 86400000;

/** The badge for these paid orders and membership end. Null if never paid. */
export function tierFor(
  plans: (string | null | undefined)[],
  validUntil: string | null | undefined,
  now = Date.now(),
): Tier | null {
  if (!plans.length) return null;
  const paid = plans.reduce((n, plan) => n + (plan === "annual" ? 12 : 1), 0);
  const ahead = validUntil
    ? Math.max(0, Math.ceil((new Date(validUntil).getTime() - now) / MONTH_MS))
    : 0;
  const months = Math.max(0, paid - ahead);
  const index = TIERS.findIndex((t) => months >= t.from);
  const tier = TIERS[index];
  const up = index > 0 ? TIERS[index - 1] : null;
  return {
    id: tier.id,
    name: tier.name,
    months,
    next: up ? { name: up.name, months: up.from - months } : null,
  };
}

/** "Te faltan 2 meses para Plata", or null at Oro. */
export function tierNextLabel(t: Tier) {
  if (!t.next) return null;
  return (
    "Te " +
    (t.next.months === 1 ? "falta 1 mes" : "faltan " + t.next.months + " meses") +
    " para " +
    t.next.name
  );
}

/** "Conductor Oro · 14 meses", as the badge reads. */
export function tierLabel(t: Tier) {
  return (
    "Conductor " +
    t.name +
    (t.months ? " · " + t.months + (t.months === 1 ? " mes" : " meses") : "")
  );
}
