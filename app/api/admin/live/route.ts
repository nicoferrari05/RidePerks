import { cookies } from "next/headers";
import { ADMIN_COOKIE_NAME, verifySessionToken } from "@/lib/adminAuth";
import { getSupabaseAdmin } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

// Admin → Métricas → "Usos en vivo" (#24): today's uses (Panama time),
// polled every few seconds by components/platform/admin/LiveUses.tsx.
// Business and benefit only: no driver data leaves this route.
export async function GET() {
  const token = (await cookies()).get(ADMIN_COOKIE_NAME)?.value;
  if (!(await verifySessionToken(token)))
    return Response.json({ error: "No autorizado." }, { status: 401 });
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Panama",
  });
  const since = today + "T00:00:00-05:00";
  const db = getSupabaseAdmin();
  const [recent, all] = await Promise.all([
    db
      .from("rp_redemptions")
      .select(
        "id,benefit_title,business_name,savings_amount,purchase_amount,redeemed_via,redeemed_at",
      )
      .gte("redeemed_at", since)
      .order("redeemed_at", { ascending: false })
      .limit(15),
    db
      .from("rp_redemptions")
      .select("savings_amount")
      .gte("redeemed_at", since)
      .limit(5000),
  ]);
  if (recent.error || all.error)
    return Response.json(
      { error: "No pudimos cargar los usos." },
      { status: 503 },
    );
  return Response.json(
    {
      count: all.data.length,
      savings: all.data.reduce((sum, r) => sum + Number(r.savings_amount || 0), 0),
      recent: recent.data,
      at: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
