import "server-only";
import { canRate } from "./driver-rules";
import { panamaDate } from "./app-api";
import { mediaUrl } from "./data";
import type { Benefit, Redemption } from "./types";

// The shapes the phone app receives for driver screens: only what it draws,
// with dates already written the way the web writes them.

export function dateLabel(value: string) {
  return panamaDate(value, { day: "numeric", month: "short", year: "numeric" });
}

/** The Panama calendar day, "2026-12-22": what the app groups by. */
export function panamaDay(value: string | Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Panama" }).format(new Date(value));
}

export function redemptionRow(r: Redemption, now: number) {
  return {
    id: r.id,
    benefit_title: r.benefit_title,
    business_name: r.business_name,
    savings_amount: r.savings_amount === null ? null : Number(r.savings_amount),
    date_label: dateLabel(r.redeemed_at),
    // Actividad by day, with logos and a detail (December 22, 2026); older
    // apps ignore them.
    benefit_id: r.benefit_id ?? null,
    logo: mediaUrl(r.rp_businesses?.logo_path ?? null) ?? null,
    at: r.redeemed_at,
    day: panamaDay(r.redeemed_at),
    time_label: panamaDate(r.redeemed_at, { hour: "numeric", minute: "2-digit" }),
    can_rate: canRate(r, now),
    // Always null since December 19, 2026 (no "¿Cuánto pagaste?"); app
    // builds from December 18 still read it.
    paid: null,
  };
}

export function benefitTile(
  b: Benefit & { logo?: string | null; status?: string | null },
) {
  return {
    id: b.id,
    title: b.title,
    description: b.description,
    category: b.category,
    discount_label: b.discount_label,
    business: { name: b.rp_businesses.name, address: b.rp_businesses.address },
    logo: b.logo ?? null,
    // The business's first photo: the app's Destacados carousel (December 10, 2026).
    photo: mediaUrl(b.rp_businesses.photo_paths?.[0]) ?? null,
    status: b.status ?? null,
  };
}
