import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { tierFor, type Tier } from "./tier-rules";

export { tierLabel, tierNextLabel, type Tier } from "./tier-rules";

/** The driver's badge, or null (never paid, or the lookup failed). */
export async function driverTier(driverId: string): Promise<Tier | null> {
  const db = getSupabaseAdmin();
  const [orders, membership] = await Promise.all([
    db
      .from("rp_payment_orders")
      .select("plan")
      .eq("driver_id", driverId)
      .eq("status", "paid")
      .limit(500),
    db
      .from("rp_memberships")
      .select("valid_until")
      .eq("driver_id", driverId)
      .maybeSingle(),
  ]);
  // A badge is decoration: never fail a screen over it.
  if (orders.error || membership.error) return null;
  return tierFor(
    (orders.data || []).map((o) => o.plan as string | null),
    membership.data?.valid_until as string | null,
  );
}
