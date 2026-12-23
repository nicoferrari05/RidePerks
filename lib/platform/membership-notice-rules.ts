// The rules behind the daily membership notices (membership-notices.ts),
// kept apart with no server imports so tests/membership-notices.test.mjs
// can run them.

const label = new Intl.DateTimeFormat("es-PA", {
  day: "numeric",
  month: "long",
  timeZone: "America/Panama",
});

export type Due = { driver_id: string; valid_until: string };
/** `week` and `month`: that long after it ended and they haven't come back. */
export type NoticeKind = "expiring" | "expired" | "week" | "month";
/** What they'd lose by leaving, said in the notice (December 23, 2026). */
export type Stake = { saved?: number; points?: number };
export type Notice = Due & { kind: NoticeKind; title: string; body: string; href: string };
export type AccessState = {
  status?: string;
  lifetime?: boolean;
  has_access?: boolean;
  valid_until?: string | null;
} | null;

const DAY = 86400000;
/** The cheapest redemption: 7 days (rp_redeem_points). */
const REDEEM_POINTS = 500;

/**
 * The memberships each daily run looks at: paid time ending in 1-3 days, and
 * time that ended in the last two. Two days each, so a run that is late or
 * doesn't happen leaves nobody without a notice; a notice already sent isn't
 * sent again (membership-notices.ts). They were exactly 24 hours until
 * December 22, 2026.
 */
export function noticeWindows(now: number) {
  return {
    expiring: { from: now + DAY, until: now + 3 * DAY },
    expired: { from: now - 2 * DAY, until: now },
    // Yappy charges nothing by itself, so forgetting is the usual way to
    // leave. Two more reminders after the first, and no others.
    week: { from: now - 9 * DAY, until: now - 7 * DAY },
    month: { from: now - 32 * DAY, until: now - 30 * DAY },
    /** Notices sent since then count as sent. An older one with the same
     * words is last year's: an annual membership ends on the same date. */
    sentSince: now - 30 * DAY,
  };
}

/** Runs `job` over `items`, at most `limit` at a time, keeping the order. */
export async function inBatches<T, R>(items: T[], limit: number, job: (item: T) => Promise<R>) {
  const results: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await job(items[i]);
      }
    }),
  );
  return results;
}

/** The notice for one driver, or null when it no longer applies. */
export function noticeFor(
  row: Due,
  kind: NoticeKind,
  state: AccessState,
  lastPlan: "monthly" | "annual",
  { saved = 0, points = 0 }: Stake = {},
): Notice | null {
  if (!state || state.status !== "enabled" || state.lifetime) return null;
  // Renewed, or given more time since: the access now ends later.
  if (state.valid_until && Date.parse(state.valid_until) > Date.parse(row.valid_until) + 60000) return null;
  if (kind !== "expiring" && state.has_access) return null;
  const day = label.format(new Date(row.valid_until));
  const href = "/driver/membership?plan=" + lastPlan + "&pagar=1";
  // "Ya ahorraste $34.20": their own figure is the best reason to stay.
  const sofar = saved >= 1 ? "Ya ahorraste $" + saved.toFixed(2) + " con RidePerks. " : "";
  if (kind === "week" || kind === "month") {
    const title = kind === "week" ? "Tus descuentos te esperan" : "¿Volvemos a ahorrar?";
    // Enough points for free days: they can come back without paying.
    if (points >= REDEEM_POINTS)
      return {
        ...row,
        kind,
        title,
        body: "Tienes " + points.toLocaleString("es-PA") + " puntos: canjéalos en Recompensas y usa tus descuentos " +
          (points >= 2000 ? "30" : "7") + " días sin pagar.",
        href: "/driver/rewards",
      };
    return {
      ...row,
      kind,
      title,
      body: sofar + "Renueva con Yappy cuando quieras y vuelve a usarlos al momento.",
      href,
    };
  }
  return kind === "expiring"
    ? {
        ...row,
        kind,
        title: "Tu membresía vence el " + day,
        body: sofar + "Renueva con Yappy en un par de toques. Si renuevas antes, el tiempo nuevo se suma al que te queda.",
        href,
      }
    : {
        ...row,
        kind,
        title: "Tu membresía venció el " + day,
        body: sofar + "Renuévala con Yappy para volver a usar tus descuentos. Tu historial y tus puntos siguen aquí.",
        href,
      };
}
