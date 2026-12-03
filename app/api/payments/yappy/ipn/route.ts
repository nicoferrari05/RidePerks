import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { verifyYappyNotification } from "@/lib/payments/yappy-protocol";
import { notifyPaymentReceived } from "@/lib/email";
import { schedulePush } from "@/lib/platform/push";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  // Continue accepting already-issued payment notifications even when new checkout is disabled.
  const secret = process.env.YAPPY_SECRET_KEY,
    domain = process.env.YAPPY_DOMAIN;
  if (!secret || !domain)
    return NextResponse.json({ success: false }, { status: 503 });
  const notification = verifyYappyNotification(
    request.nextUrl.searchParams,
    secret,
    domain,
  );
  if (!notification)
    return NextResponse.json({ success: false }, { status: 401 });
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
  // Only the first confirmation sends a receipt; repeated notices are silent.
  if (!error && notification.status === "E" && before.data?.status !== "paid")
    await notifyPaymentReceived(notification.orderId).catch(() => {});
  if (!error) schedulePush();
  return NextResponse.json(
    { success: !error },
    { status: error ? 503 : 200, headers: { "Cache-Control": "no-store" } },
  );
}
