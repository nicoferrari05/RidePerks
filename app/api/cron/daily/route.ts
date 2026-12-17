import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { notifyMembershipExpiring } from "@/lib/email";
import { pickDriverOfTheMonth, sendMonthlySummaries } from "@/lib/monthly";
import { flushPush } from "@/lib/platform/push";
import { forgetClosedEmails } from "@/lib/platform/account-closure";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
// Vercel Cron calls this once a day with "Authorization: Bearer $CRON_SECRET".
// 1) Stale pending Yappy orders expire (a late confirmed notice still applies).
// 2) Drivers whose paid time ends in 2–3 days get a renewal reminder: by
//    email, and in the bell (a push on iPhone) whose tap opens Membresía
//    with their last plan ready, so renewing is two taps (#11).
// 3) On the 1st (Panama), the driver of the month; days 1-7, the monthly
//    summary for drivers without membership (lib/monthly.ts). A failure
//    there is reported in the response and doesn't stop the rest.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const sent = Buffer.from(request.headers.get("authorization") || "");
  const expected = Buffer.from("Bearer " + (secret || ""));
  if (
    !secret ||
    sent.length !== expected.length ||
    !timingSafeEqual(sent, expected)
  )
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  const db = getSupabaseAdmin();
  const expired = await db.rpc("rp_expire_stale_orders");
  // 4) Accounts closed before December 17, 2026 lose their stored email.
  const forgotten = await forgetClosedEmails();
  const from = new Date(Date.now() + 2 * 86400000).toISOString();
  const until = new Date(Date.now() + 3 * 86400000).toISOString();
  const due = await db
    .from("rp_memberships")
    .select("driver_id,valid_until")
    .gte("valid_until", from)
    .lt("valid_until", until);
  let reminded = 0;
  for (const row of due.data || []) {
    const state = await db.rpc("rp_access_state", { p_driver: row.driver_id });
    if (state.error || state.data?.lifetime || state.data?.status !== "enabled")
      continue;
    await remindInApp(row.driver_id, row.valid_until);
    if (await notifyMembershipExpiring(row.driver_id, row.valid_until))
      reminded++;
  }
  const monthly = async <T,>(job: () => Promise<T>) => {
    try {
      return await job();
    } catch (e) {
      console.error(e);
      return "error";
    }
  };
  const winner = await monthly(() => pickDriverOfTheMonth());
  const summaries = await monthly(() => sendMonthlySummaries());
  // The driver of the month's notice, and anything a failed send left.
  await flushPush();
  return NextResponse.json({
    expiredOrders: expired.error ? null : expired.data,
    forgottenEmails: forgotten,
    reminded,
    driverOfTheMonth: winner && typeof winner === "object" ? winner.new : winner,
    summaries,
  });
}

const until = new Intl.DateTimeFormat("es-PA", {
  day: "numeric",
  month: "long",
  timeZone: "America/Panama",
});

// The bell's renewal notice. Never stops the email or the rest of the job.
async function remindInApp(driverId: string, validUntil: string) {
  const db = getSupabaseAdmin();
  try {
    const last = await db
      .from("rp_payment_orders")
      .select("plan")
      .eq("driver_id", driverId)
      .eq("status", "paid")
      .order("paid_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const plan = last.data?.plan === "annual" ? "annual" : "monthly";
    const { error } = await db.from("rp_notifications").insert({
      user_id: driverId,
      kind: "payment",
      title: "Tu membresía vence el " + until.format(new Date(validUntil)),
      body: "Renueva en dos toques: tu plan y tu número de Yappy ya están listos. Si renuevas antes, el tiempo nuevo se suma al que te queda.",
      href: "/driver/membership?plan=" + plan,
    });
    if (error) console.error("[cron] renewal notice", error.message);
  } catch (e) {
    console.error("[cron] renewal notice", e);
  }
}
