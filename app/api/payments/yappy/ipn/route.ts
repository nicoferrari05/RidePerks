import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { verifyYappyNotification } from "@/lib/payments/yappy-protocol";
import { notifyPaymentReceived } from "@/lib/email";
import { schedulePush } from "@/lib/platform/push";
import { trackLater } from "@/lib/analytics";
import { reportNotice } from "@/lib/payments/notice-alert";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  // Continue accepting already-issued payment notifications even when new checkout is disabled.
  const secret = process.env.YAPPY_SECRET_KEY,
    domain = process.env.YAPPY_DOMAIN;
  // Only a payment made ("E") that isn't applied costs someone money.
  const claimed = request.nextUrl.searchParams.get("orderId") || "";
  const paid = request.nextUrl.searchParams.get("status") === "E";
  if (!secret || !domain) {
    if (paid) reportNotice("unconfigured", claimed, false);
    return NextResponse.json({ success: false }, { status: 503 });
  }
  const notification = verifyYappyNotification(
    request.nextUrl.searchParams,
    secret,
    domain,
  );
  if (!notification) {
    if (paid) reportNotice("unverified", claimed, false);
    return NextResponse.json({ success: false }, { status: 401 });
  }
  const db = getSupabaseAdmin();
  const before = await db
    .from("rp_payment_orders")
    .select("status")
    .eq("id", notification.orderId)
    .maybeSingle();
  const { error } = await db.rpc("rp_apply_payment", {
    p_order: notification.orderId,
    p_status: notification.status,
    p_domain: notification.domain,
  });
  if (error && notification.status === "E")
    reportNotice(
      error.message === "Orden inexistente." ? "unknown-order" : "not-applied",
      notification.orderId,
      true,
      error.message,
    );
  // Only the first confirmation sends a receipt; repeated notices are silent.
  if (!error && notification.status === "E" && before.data?.status !== "paid") {
    await notifyPaymentReceived(notification.orderId).catch(() => {});
    // Funnel (#28): a payment, and whether the driver had paid before.
    const orderId = notification.orderId;
    trackLater(async () => {
      const order = await db
        .from("rp_payment_orders")
        .select("driver_id,plan")
        .eq("id", orderId)
        .maybeSingle();
      if (!order.data) return null;
      const paid = await db
        .from("rp_payment_orders")
        .select("id", { count: "exact", head: true })
        .eq("driver_id", order.data.driver_id)
        .eq("status", "paid");
      return [
        "membership_paid",
        order.data.driver_id as string,
        { plan: order.data.plan === "annual" ? "annual" : "monthly", renewal: (paid.count ?? 1) > 1 },
      ];
    });
  }
  if (!error) schedulePush();
  return NextResponse.json(
    { success: !error },
    { status: error ? 503 : 200, headers: { "Cache-Control": "no-store" } },
  );
}
