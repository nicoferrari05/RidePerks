import { appOptions, appRoute, requireAppProfile } from "@/lib/platform/app-api";
import { getRatedRedemptions, getTotalSavings } from "@/lib/platform/data";
import { panamaDay, redemptionRow } from "@/lib/platform/app-driver";

// Actividad: every use (up to 500), with whether it can still be rated, and
// the exact total saved (all uses, the same figure as Inicio's "Total").
export const GET = appRoute(async () => {
  const p = await requireAppProfile("driver");
  const [rows, total] = await Promise.all([getRatedRedemptions(p.id), getTotalSavings(p.id)]);
  const now = Date.now();
  return { rows: rows.map((r) => redemptionRow(r, now)), total, today: panamaDay(new Date()) };
});

export const OPTIONS = appOptions;
