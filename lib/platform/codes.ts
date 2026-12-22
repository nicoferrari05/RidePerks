import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { getMonthlySavings, getTotalSavings, rateLimit } from "./data";
import { uuidSchema } from "./validation";
import { AppError } from "./app-api";
import type { Profile } from "./types";
import { driverTier } from "./tiers";
import { milestonesPassed } from "./milestones";

// One-time benefit codes (the QR a driver shows at the counter). Shared by
// the web (/api/platform/token) and the phone app (/api/app/driver/codes).

export type IssuedCode = {
  token: string;
  short_code?: string;
  expires_at: string;
  /** Seconds left by our clock: a phone whose clock is wrong would show a
   * good code as expired (December 21, 2026). */
  expires_in?: number;
  status: string;
  /** Seniority badge shown with the code (#18), e.g. "Conductor Oro". */
  tier?: string | null;
};

const secondsLeft = (expiresAt: string) =>
  Math.max(0, Math.round((Date.parse(expiresAt) - Date.now()) / 1000));

export async function issueCode(
  profile: Profile,
  benefitId: unknown,
): Promise<IssuedCode> {
  const id = uuidSchema.safeParse(benefitId);
  if (!id.success) throw new AppError("Beneficio inválido.", 400);
  // A test business's benefit is out of the catalog for non-testers; an
  // old link or favorite mustn't still produce a code for it.
  if (!profile.is_tester) {
    const hidden = await getSupabaseAdmin()
      .from("rp_benefits")
      .select("id, rp_businesses!inner(is_test)")
      .eq("id", id.data)
      .eq("rp_businesses.is_test", true)
      .maybeSingle();
    if (hidden.data) throw new AppError("Este beneficio no está disponible.", 400);
  }
  let result;
  try {
    await rateLimit("token:" + profile.id, 30, 600);
    result = await getSupabaseAdmin().rpc("rp_issue_token", {
      p_driver: profile.id,
      p_benefit: id.data,
    });
  } catch (e) {
    throw new AppError(e instanceof Error ? e.message : "Intenta nuevamente.", 429);
  }
  if (result.error)
    throw new AppError(
      result.error.code === "P0001"
        ? result.error.message
        : "No pudimos generar el código.",
      // 402: no active membership, so the screen offers to pay right there
      // instead of a bare error (December 18, 2026).
      result.error.code === "P0001" && result.error.message.startsWith("Activa tu membresía")
        ? 402
        : 400,
    );
  const tier = await driverTier(profile.id);
  const code = result.data as IssuedCode;
  return {
    ...code,
    expires_in: secondsLeft(code.expires_at),
    tier: tier ? "Conductor " + tier.name : null,
  };
}

/**
 * What one confirmed use gave: its points, the month and the total so far,
 * and the mark it passed or moved closer to. Null if any of it can't be
 * read: the driver still sees what they saved.
 */
async function rewardOf(driverId: string, redemptionId: string, saved: number | null) {
  try {
    const [month, total, points] = await Promise.all([
      getMonthlySavings(driverId),
      getTotalSavings(driverId),
      getSupabaseAdmin()
        .from("rp_points")
        .select("points")
        .eq("driver_id", driverId)
        .eq("source", "redemption:" + redemptionId)
        .maybeSingle(),
    ]);
    return { points: Number(points.data?.points ?? 0), month, total, ...milestonesPassed(total, saved) };
  } catch {
    return null;
  }
}

/** Whether the counter already confirmed it (status "used"). */
export async function codeStatus(driverId: string, token: unknown) {
  const parsed = uuidSchema.safeParse(token);
  if (!parsed.success) throw new AppError("Código inválido.", 400);
  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from("rp_qr_tokens")
    .select("id,status,expires_at")
    .eq("token", parsed.data)
    .eq("driver_id", driverId)
    .maybeSingle();
  if (error) throw new AppError("No pudimos consultar el código.", 503);
  if (!data) throw new AppError("Código no encontrado.", 404);
  const code = { status: data.status as string, expires_at: data.expires_at as string };
  if (code.status !== "used") return code;
  // Once confirmed: the use's saving (exact savings, December 18, 2026).
  const use = await db
    .from("rp_redemptions")
    .select("id,savings_amount")
    .eq("qr_token_id", data.id)
    .eq("driver_id", driverId)
    .maybeSingle();
  if (use.error || !use.data) return code;
  const r = use.data;
  // The driver's first use ever: the app asks for a store rating right
  // after it (December 18, 2026, the user's request).
  const uses = await db
    .from("rp_redemptions")
    .select("id", { count: "exact", head: true })
    .eq("driver_id", driverId);
  const saved = r.savings_amount === null ? null : Number(r.savings_amount);
  return {
    ...code,
    first_use: !uses.error && uses.count === 1,
    // What the "Ahorraste" screen celebrates (December 22, 2026); older
    // apps ignore it.
    reward: await rewardOf(driverId, r.id as string, saved),
    use: {
      id: r.id as string,
      savings_amount: saved,
      // Always null since December 19, 2026; app builds from December 18
      // still read it.
      paid: null,
    },
  };
}
