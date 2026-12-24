import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { ADMIN_COOKIE_NAME, verifySessionToken } from "@/lib/adminAuth";
import { PIN_COOKIE_NAME, readPinSession } from "@/lib/pinAuth";
import { sessionUserId } from "./supabase";
import { uuidSchema } from "./validation";
import { catalogCached } from "./catalog-cache";
import type {
  Profile,
  Benefit,
  Business,
  Redemption,
  Verification,
  AppNotification,
} from "./types";
// The session JWT is verified locally (asymmetric signing keys), which saves
// a round trip to Supabase Auth on every page and action. It comes from the
// web's cookies or the phone app's bearer token (see sessionUserId), so
// every function below serves both. A closed account counts as signed out
// right away even while its token is still unexpired; its login is also
// banned, so the token can't be refreshed.
export const currentProfile = cache(async (): Promise<Profile | null> => {
  const id = await sessionUserId();
  if (!id) return null;
  const result = await getSupabaseAdmin()
    .from("rp_profiles")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (result.error) throw new Error("No pudimos consultar tu cuenta.");
  const profile = result.data as Profile | null;
  return profile && !profile.closed_at ? profile : null;
});
export async function requireDriver() {
  const profile = await currentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "business") redirect("/business");
  return profile;
}
// Cached per request: the portal layout and each page both need it.
export const requireBusiness = cache(async () => {
  const profile = await currentProfile();
  if (!profile) redirect("/business/login");
  if (profile.role !== "business") redirect("/driver/dashboard");
  if (profile.status === "suspended")
    return { profile, business: null, role: null, businesses: [] };
  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from("rp_business_members")
    .select(
      "business_id,role,rp_businesses!inner(" + BUSINESS_PUBLIC + ",pin_set_at)",
    )
    .eq("user_id", profile.id)
    .eq("is_active", true)
    .eq("rp_businesses.is_active", true)
    // Always the same first one: it is what opens until somebody chooses.
    .order("role")
    .order("created_at")
    .order("business_id");
  if (error) throw new Error("No pudimos consultar tus comercios.");
  const rows = (data || []) as unknown as {
    role: "owner" | "staff";
    rp_businesses: Business;
  }[];
  const businesses = rows.map((row) => ({
    business: row.rp_businesses,
    role: row.role,
  }));
  // The web remembers the chosen business in a cookie; the phone app sends
  // its choice in a header.
  const selected =
    (await headers()).get("x-rp-business") ||
    (await cookies()).get("rp_business_id")?.value;
  const current =
    businesses.find((row) => row.business.id === selected) || businesses[0];
  return {
    profile,
    business: current?.business || null,
    role: current?.role || null,
    businesses,
  };
});
export async function requireAdmin() {
  const token = (await cookies()).get(ADMIN_COOKIE_NAME)?.value;
  if (!(await verifySessionToken(token)))
    redirect("/admin/login?next=/admin/verifications");
}
// The business behind this device's PIN session, or null when there is no
// session or its PIN was changed/removed or the business paused since.
export const pinBusiness = cache(async () =>
  pinBusinessFrom((await cookies()).get(PIN_COOKIE_NAME)?.value),
);
/** Same check for a PIN session the phone app sends in a header. */
export async function pinBusinessFrom(value: string | undefined | null) {
  const session = readPinSession(value);
  if (!session) return null;
  const { data, error } = await getSupabaseAdmin()
    .from("rp_businesses")
    .select("id,name,address")
    .eq("id", session.businessId)
    .eq("is_active", true)
    .eq("pin_version", session.version)
    .not("pin_hash", "is", null)
    .maybeSingle();
  if (error) throw new Error("No pudimos consultar el comercio.");
  return data
    ? {
        ...(data as Pick<Business, "id" | "name" | "address">),
        version: session.version,
      }
    : null;
}
// Accepts either the full token (from the QR/camera) or the six-character
// fallback code a driver can read out loud / type by hand. The redeem
// transactions only ever see a real token uuid — this is a plain, read-only
// lookup ahead of them, not a security boundary.
export async function resolveQrToken(value: unknown) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (uuidSchema.safeParse(raw).success) return raw;
  if (!/^[0-9a-f]{6}$/i.test(raw)) return null;
  const resolved = await getSupabaseAdmin()
    .from("rp_qr_tokens")
    .select("token")
    .eq("short_code", raw.toUpperCase())
    .eq("status", "pending")
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  return resolved.data ? (resolved.data.token as string) : null;
}
// Business columns safe to show drivers (never the PIN hash).
export const BUSINESS_PUBLIC =
  "id,name,category,address,phone,description,is_active,owner_user_id,hours,logo_path,photo_paths,latitude,longitude,branches";
export const MEDIA_BUCKET = "rp-business-media";
/** Public URL of a business logo or photo stored in the media bucket. */
export function mediaUrl(path: string | null | undefined) {
  const base = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!path || !base) return null;
  return (
    base.replace(/\/$/, "") +
    "/storage/v1/object/public/" +
    MEDIA_BUCKET +
    "/" +
    path.split("/").map(encodeURIComponent).join("/")
  );
}
/** The live benefits, shared by every driver (cached: catalog-cache.ts). */
const catalogBenefits = catalogCached(
  async (tester: boolean, today: string): Promise<Benefit[]> => {
    let query = getSupabaseAdmin()
      .from("rp_benefits")
      .select("*, rp_businesses!inner(" + BUSINESS_PUBLIC + ")")
      .eq("is_active", true)
      .eq("rp_businesses.is_active", true);
    // Test businesses only show to testers (202612040002_test_businesses.sql).
    if (!tester) query = query.eq("rp_businesses.is_test", false);
    const { data, error } = await query
      .or(`valid_from.is.null,valid_from.lte.${today}`)
      .or(`valid_until.is.null,valid_until.gte.${today}`)
      .order("created_at", { ascending: false });
    if (error)
      throw new Error("No pudimos cargar los beneficios. Intenta nuevamente.");
    return data as unknown as Benefit[];
  },
  "benefits",
);
export const getBenefits = cache(async (): Promise<Benefit[]> => {
  const me = await requireDriver();
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Panama",
  });
  return catalogBenefits(Boolean(me.is_tester), today);
});
/** Ids of the benefits and businesses this driver saved. */
export const getFavorites = cache(async (driverId: string) => {
  const db = getSupabaseAdmin();
  const [benefits, businesses] = await Promise.all([
    db.from("rp_favorite_benefits").select("benefit_id").eq("driver_id", driverId),
    db
      .from("rp_favorite_businesses")
      .select("business_id")
      .eq("driver_id", driverId),
  ]);
  if (benefits.error || businesses.error)
    throw new Error("No pudimos cargar tus favoritos.");
  return {
    benefits: new Set(benefits.data.map((r) => r.benefit_id as string)),
    businesses: new Set(businesses.data.map((r) => r.business_id as string)),
  };
});
export const unreadNotifications = cache(async (userId: string) => {
  const { count, error } = await getSupabaseAdmin()
    .from("rp_notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("read_at", null);
  // The bell is secondary: never break a screen because it failed.
  return error ? 0 : count || 0;
});
export async function getNotifications(
  userId: string,
): Promise<AppNotification[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("rp_notifications")
    .select("id,kind,title,body,href,read_at,created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(60);
  if (error) throw new Error("No pudimos cargar tus notificaciones.");
  return data;
}
const catalogSwitch = catalogCached(async (): Promise<boolean> => {
  const { data, error } = await getSupabaseAdmin()
    .from("rp_settings")
    .select("value")
    .eq("key", "catalog_live")
    .maybeSingle();
  if (error) throw new Error("No pudimos consultar el catálogo.");
  return data?.value === true;
}, "live");
export const catalogLive = cache(() => catalogSwitch());
/** The team's and the store reviewers' accounts (is_tester) always see the
 * catalog, test businesses included, also while it's off for everyone. */
export const catalogLiveFor = (p: { is_tester?: boolean | null }) =>
  p.is_tester ? Promise.resolve(true) : catalogLive();
export async function getRedemptions(driverId: string): Promise<Redemption[]> {
  if ((await requireDriver()).id !== driverId)
    throw new Error("No autorizado.");
  const { data, error } = await getSupabaseAdmin()
    .from("rp_redemptions")
    .select(
      "id,benefit_id,benefit_title,business_name,savings_amount,redeemed_at,rp_businesses(logo_path)",
    )
    .eq("driver_id", driverId)
    .order("redeemed_at", { ascending: false })
    .limit(500);
  if (error) throw new Error("No pudimos cargar tu historial.");
  return data as unknown as Redemption[];
}
/** History plus whether each recent use was already rated. */
export async function getRatedRedemptions(driverId: string) {
  const rows = await getRedemptions(driverId);
  const { data, error } = await getSupabaseAdmin()
    .from("rp_redemption_feedback")
    .select("redemption_id")
    .eq("driver_id", driverId)
    .gte("created_at", new Date(Date.now() - 60 * 86400000).toISOString());
  if (error) throw new Error("No pudimos cargar tu historial.");
  const rated = new Set(data.map((r) => r.redemption_id as string));
  return rows.map((r) => ({ ...r, rated: rated.has(r.id) }));
}
export async function getVerification(
  driverId: string,
): Promise<Verification | null> {
  if ((await requireDriver()).id !== driverId)
    throw new Error("No autorizado.");
  const { data, error } = await getSupabaseAdmin()
    .from("rp_verifications")
    .select("*")
    .eq("driver_id", driverId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("No pudimos cargar tu verificación.");
  return data;
}
export async function rateLimit(key: string, limit = 10, seconds = 600) {
  const { data, error } = await getSupabaseAdmin().rpc("rp_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_seconds: seconds,
  });
  if (error)
    throw new Error("No pudimos procesar la solicitud. Intenta más tarde.");
  if (!data)
    throw new Error(
      "Demasiados intentos. Espera unos minutos y vuelve a intentar.",
    );
}

// A driver's savings this month (Panama time) and in total, summed exactly
// by the database in one query (rp_driver_savings, December 18, 2026; it was
// paged and added up here in floating point before).
const driverSavings = cache(async (driverId: string) => {
  const { data, error } = await getSupabaseAdmin().rpc("rp_driver_savings", {
    p_driver: driverId,
  });
  if (error || !data) throw new Error("No pudimos calcular tu ahorro.");
  const v = data as Record<string, number | string>;
  return {
    month: { total: Number(v.month_total), count: Number(v.month_count) },
    total: { total: Number(v.total), count: Number(v.count) },
  };
});

export async function getMonthlySavings(driverId: string) {
  if ((await requireDriver()).id !== driverId)
    throw new Error("No autorizado.");
  return (await driverSavings(driverId)).month;
}

export async function getTotalSavings(driverId: string) {
  if ((await requireDriver()).id !== driverId)
    throw new Error("No autorizado.");
  return (await driverSavings(driverId)).total;
}
