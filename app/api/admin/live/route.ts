import { cookies } from "next/headers";
import { ADMIN_COOKIE_NAME, verifySessionToken } from "@/lib/adminAuth";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { allRows } from "@/lib/platform/all-rows";

export const dynamic = "force-dynamic";

// Admin → Métricas → "Usos en vivo" (#24): today's uses (Panama time),
// polled every few seconds by components/platform/admin/LiveUses.tsx.
// Business and benefit only: no driver data leaves this route. Test
// businesses stay out, as in the rest of the numbers.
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
        "id,benefit_title,business_name,savings_amount,purchase_amount,redeemed_via,redeemed_at,rp_businesses!inner(is_test)",
      )
      .eq("rp_businesses.is_test", false)
      .gte("redeemed_at", since)
      .order("redeemed_at", { ascending: false })
      .limit(15),
    allRows((from, to) =>
      db
        .from("rp_redemptions")
        .select("savings_amount,rp_businesses!inner(is_test)")
        .eq("rp_businesses.is_test", false)
        .gte("redeemed_at", since)
        .order("id")
        .range(from, to),
    ),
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
      recent: recent.data.map((r) => ({
        id: r.id,
        benefit_title: r.benefit_title,
        business_name: r.business_name,
        savings_amount: r.savings_amount,
        purchase_amount: r.purchase_amount,
        redeemed_via: r.redeemed_via,
        redeemed_at: r.redeemed_at,
      })),
      at: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
