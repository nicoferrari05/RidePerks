import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import {
  BUSINESS_PUBLIC,
  catalogLiveFor,
  getBenefits,
  getFavorites,
  getMonthlySavings,
  getRedemptions,
  getTotalSavings,
  getVerification,
  unreadNotifications,
} from "./data";
import {
  businessMedia,
  decorateBenefit,
  matches,
  openFilter,
} from "./catalog";
import { statusLine } from "./hours";
import { businessPlaces, readBranches } from "./map-area";
import { uuidSchema } from "./validation";
import { catalogCached } from "./catalog-cache";
import { pointsBalance } from "./rewards";
import { membershipNotice } from "./driver-rules";
import { panamaDate } from "./app-api";
import type { Benefit, Business, Profile, Redemption } from "./types";
import type { CatalogFilter } from "@/components/platform/driver/views";

// What each driver screen shows, loaded once for both the web pages
// (app/driver/*) and the phone app (/api/app/driver/*), so the two always
// show the same data under the same rules.

export const NO_FILTER: CatalogFilter = {
  q: "",
  category: "",
  open: false,
  saved: false,
};

export async function dashboardData(p: Profile) {
  const [history, monthly, total, live, access, unread, verification, points] =
    await Promise.all([
      getRedemptions(p.id),
      getMonthlySavings(p.id),
      getTotalSavings(p.id),
      catalogLiveFor(p),
      getSupabaseAdmin().rpc("rp_access_state", { p_driver: p.id }),
      unreadNotifications(p.id),
      p.status === "verified" ? null : getVerification(p.id),
      pointsBalance(p.id),
    ]);
  if (access.error) throw new Error("No pudimos consultar tu membresía.");
  const [benefits, favorites] = live
    ? await Promise.all([getBenefits(), getFavorites(p.id)])
    : ([[], null] as [Benefit[], null]);
  const now = new Date();
  const featured = benefits.slice(0, 6).map((b) => decorateBenefit(b, now));
  return {
    history,
    monthly,
    total,
    live,
    featured,
    quick: favorites ? quickBenefits(benefits, history, favorites.benefits, now) : [],
    hasAccess: Boolean(access.data?.has_access),
    // Renew / reactivate card on Inicio (null when nothing is due).
    membership: membershipNotice(access.data, p.status === "verified", now),
    /** Paid or was given time before: the setup checklist is behind them. */
    hadMembership: Boolean(access.data?.valid_until),
    verificationPending: verification?.status === "pending",
    unread,
    /** Rewards balance; null if it couldn't be read. */
    points,
  };
}

/**
 * Inicio's quick access (#8): the benefits a driver is most likely to use
 * next, so their code is two taps from opening the app. The last ones used
 * come first, then saved ones; only what is still in the catalog.
 */
export function quickBenefits(
  benefits: Benefit[],
  history: Redemption[],
  saved: Set<string>,
  now = new Date(),
  max = 4,
) {
  const byId = new Map(benefits.map((b) => [b.id, b]));
  const picked: { id: string; recent: boolean }[] = [];
  const add = (id: string | undefined, recent: boolean) => {
    if (id && byId.has(id) && !picked.some((q) => q.id === id))
      picked.push({ id, recent });
  };
  // Two recent ones at most, so saved favorites still get a place.
  for (const r of history) {
    if (picked.length >= 2) break;
    add(r.benefit_id, true);
  }
  for (const id of saved) {
    if (picked.length >= max) break;
    add(id, false);
  }
  return picked.slice(0, max).map((q) => ({
    ...decorateBenefit(byId.get(q.id)!, now),
    recent: q.recent,
  }));
}

export async function benefitsData(p: Profile, filter: CatalogFilter) {
  const live = await catalogLiveFor(p);
  if (!live) return { live, benefits: [], favorites: new Set<string>() };
  const [benefits, favorites] = await Promise.all([
    getBenefits(),
    getFavorites(p.id),
  ]);
  const now = new Date();
  const visible = benefits
    .filter(
      (b) =>
        (!filter.category || b.category === filter.category) &&
        (!filter.saved || favorites.benefits.has(b.id)) &&
        openFilter(filter.open, b.rp_businesses.hours, now) &&
        matches(
          filter.q,
          b.title,
          b.discount_label,
          b.description,
          b.rp_businesses.name,
        ),
    )
    .map((b) => decorateBenefit(b, now));
  return { live, benefits: visible, favorites: favorites.benefits };
}

/** null when the benefit doesn't exist, is paused, or the catalog is off. */
export async function benefitDetailData(p: Profile, id: string) {
  if (!uuidSchema.safeParse(id).success || !(await catalogLiveFor(p))) return null;
  const verified = p.status === "verified";
  const [benefits, favorites, sent] = await Promise.all([
    getBenefits(),
    getFavorites(p.id),
    // Only to choose the words: "Verifícate" or "Estamos revisando".
    verified ? null : getVerification(p.id).catch(() => null),
  ]);
  const b = benefits.find((b) => b.id === id);
  if (!b) return null;
  const media = businessMedia(b.rp_businesses);
  return {
    benefit: b,
    places: businessPlaces({
      ...b.rp_businesses,
      branches: readBranches(b.rp_businesses.branches),
    }),
    verified,
    inReview: sent?.status === "pending",
    saved: favorites.benefits.has(b.id),
    logo: media.logo,
    photos: media.photos,
    hours: media.hours,
    status: statusLine(b.rp_businesses.hours),
  };
}

/** The active businesses, shared by every driver (cached: catalog-cache.ts). */
const catalogBusinesses = catalogCached(async (tester: boolean) => {
  const all = getSupabaseAdmin()
    .from("rp_businesses")
    .select(BUSINESS_PUBLIC)
    .eq("is_active", true);
  const result = await (tester ? all : all.eq("is_test", false)).order("name");
  if (result.error) throw new Error("No pudimos cargar los comercios.");
  return result.data as unknown as Business[];
}, "businesses");

export async function directoryData(p: Profile, filter: CatalogFilter) {
  const live = await catalogLiveFor(p);
  if (!live) return { live, businesses: [] };
  const [all, favorites] = await Promise.all([
    catalogBusinesses(Boolean(p.is_tester)),
    getFavorites(p.id),
  ]);
  const now = new Date();
  const businesses = all
    .filter(
      (b) =>
        (!filter.saved || favorites.businesses.has(b.id)) &&
        openFilter(filter.open, b.hours, now) &&
        matches(
          filter.q,
          b.name,
          b.description,
          b.address,
          ...readBranches(b.branches).flatMap((r) => [r.label, r.address]),
        ),
    )
    .map((b) => {
      const media = businessMedia(b);
      return {
        id: b.id,
        name: b.name,
        description: b.description,
        category: b.category,
        address: b.address,
        phone: b.phone,
        latitude: b.latitude ?? null,
        longitude: b.longitude ?? null,
        branches: readBranches(b.branches),
        logo: media.logo,
        photos: media.photos,
        status: statusLine(b.hours, now),
        saved: favorites.businesses.has(b.id),
      };
    });
  return { live, businesses };
}

/** The Membresía value on Cuenta. */
export async function membershipLabel(p: Profile) {
  return (await membershipAccess(p)).label;
}

/** That value, plus whether it's active and until when (the app's card). */
export async function membershipAccess(p: Profile) {
  const access = await getSupabaseAdmin().rpc("rp_access_state", {
    p_driver: p.id,
  });
  if (access.error) throw new Error("No pudimos consultar tu membresía.");
  const state = access.data as {
    status: string;
    lifetime: boolean;
    has_access: boolean;
    valid_until: string | null;
  };
  const label =
    state.status !== "enabled"
      ? "Bloqueada"
      : state.lifetime
        ? "Permanente"
        : state.has_access
          ? "Activa"
          : state.valid_until
            ? "Vencida"
            : "Inactiva";
  const active = label === "Permanente" || label === "Activa";
  return {
    label,
    active,
    until:
      active && !state.lifetime && state.valid_until && Date.parse(state.valid_until) > Date.now()
        ? panamaDate(state.valid_until, { day: "numeric", month: "short", year: "numeric" })
        : null,
    /** The day it ended, for "Venció el 21 dic 2026". */
    ended:
      label === "Vencida" && state.valid_until
        ? panamaDate(state.valid_until, { day: "numeric", month: "short", year: "numeric" })
        : null,
  };
}
