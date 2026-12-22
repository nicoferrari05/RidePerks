// The rules behind the daily membership notices (membership-notices.ts),
// kept apart with no server imports so tests/membership-notices.test.mjs
// can run them.

const label = new Intl.DateTimeFormat("es-PA", {
  day: "numeric",
  month: "long",
  timeZone: "America/Panama",
});

export type Due = { driver_id: string; valid_until: string };
export type NoticeKind = "expiring" | "expired";
export type Notice = Due & { kind: NoticeKind; title: string; body: string; href: string };
export type AccessState = {
  status?: string;
  lifetime?: boolean;
  has_access?: boolean;
  valid_until?: string | null;
} | null;

const DAY = 86400000;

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
): Notice | null {
  if (!state || state.status !== "enabled" || state.lifetime) return null;
  // Renewed, or given more time since: the access now ends later.
  if (state.valid_until && Date.parse(state.valid_until) > Date.parse(row.valid_until) + 60000) return null;
  if (kind === "expired" && state.has_access) return null;
  const day = label.format(new Date(row.valid_until));
  const href = "/driver/membership?plan=" + lastPlan + "&pagar=1";
  return kind === "expiring"
    ? {
        ...row,
        kind,
        title: "Tu membresía vence el " + day,
        body: "Renueva con Yappy en un par de toques. Si renuevas antes, el tiempo nuevo se suma al que te queda.",
        href,
      }
    : {
        ...row,
        kind,
        title: "Tu membresía venció el " + day,
        body: "Renuévala con Yappy para volver a usar tus descuentos. Tu historial y tus puntos siguen aquí.",
        href,
      };
}
