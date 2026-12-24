import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { pickDriverOfTheMonth, sendMonthlySummaries } from "@/lib/monthly";
import { flushPush } from "@/lib/platform/push";
import { forgetClosedEmails, forgetOldMarks } from "@/lib/platform/account-closure";
import { sendMembershipNotices } from "@/lib/platform/membership-notices";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
// Vercel Cron calls this once a day with "Authorization: Bearer $CRON_SECRET".
// 1) Stale pending Yappy orders expire (a late confirmed notice still applies).
// 2) Membership notices (lib/platform/membership-notices.ts): paid time
//    ending in 2-3 days, and paid time that ended in the last day. Bell (a
//    push on iPhone) and email; the tap opens Membresía with the pay sheet
//    and the last plan ready. Never sent twice.
// 3) Days 1-7 (Panama), the driver of the month (picked once) and the monthly
//    summary: their own month for members, the members' savings for the rest
//    (lib/monthly.ts).
// 4) Accounts closed before December 17, 2026 lose their stored email.
// 5) The marks of closed accounts (up to 12 months) are erased.
// Each part's failure is reported in the response and doesn't stop the rest.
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
  const step = async <T,>(job: () => Promise<T>) => {
    try {
      return await job();
    } catch (e) {
      console.error("[cron]", e);
      return "error" as const;
    }
  };
  const db = getSupabaseAdmin();
  const expired = await db.rpc("rp_expire_stale_orders");
  const forgotten = await step(() => forgetClosedEmails());
  const marks = await step(() => forgetOldMarks());
  const notices = await step(() => sendMembershipNotices());
  const winner = await step(() => pickDriverOfTheMonth());
  const summaries = await step(() => sendMonthlySummaries());
  // Every notice above as a push, and anything a failed send left.
  await step(() => flushPush());
  return NextResponse.json({
    expiredOrders: expired.error ? null : expired.data,
    forgottenEmails: forgotten,
    forgottenMarks: marks,
    membershipNotices: notices,
    driverOfTheMonth: winner && typeof winner === "object" ? winner.new : winner,
    summaries,
  });
}
