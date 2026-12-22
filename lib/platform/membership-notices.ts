import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import {
  emailForUser,
  membershipExpiredEmail,
  membershipExpiringEmail,
  sendEmailBatch,
} from "@/lib/email";
import { allRows } from "./all-rows";
import { inBatches, noticeFor, noticeWindows, type Due, type Notice } from "./membership-notice-rules";

// The daily cron's membership notices (December 18, 2026, the user's
// request: tell drivers when their membership is about to end and when it
// ended). Each goes to the bell (a push on iPhone) and by email, and opens
// Membresía with the pay sheet ready (pagar=1) and the last plan chosen.
//
//   expiring  paid time ends in up to 3 days
//   expired   paid time just ended
//
// Built to hold up at scale: drivers are checked in parallel (a few at a
// time), the emails go out in Resend batches of up to 100, and a notice
// already sent (same driver, same title) is never sent again, so a cron run
// twice or retried doesn't repeat anything.

const PARALLEL = 8;

export async function sendMembershipNotices(now = Date.now()) {
  const db = getSupabaseAdmin();
  const windows = noticeWindows(now);
  const window = ({ from, until }: { from: number; until: number }) =>
    allRows((start, end) =>
      db
        .from("rp_memberships")
        .select("driver_id,valid_until")
        .gte("valid_until", new Date(from).toISOString())
        .lt("valid_until", new Date(until).toISOString())
        .order("driver_id")
        .range(start, end),
    );
  const [soon, ended] = await Promise.all([window(windows.expiring), window(windows.expired)]);
  if (soon.error || ended.error) throw new Error("No pudimos leer las membresías.");
  const due = [
    ...(soon.data as Due[]).map((r) => ({ row: r, kind: "expiring" as const })),
    ...(ended.data as Due[]).map((r) => ({ row: r, kind: "expired" as const })),
  ];
  if (!due.length) return { expiring: 0, expired: 0, emailed: 0 };

  const notices = (
    await inBatches(due, PARALLEL, async ({ row, kind }) => {
      const [state, last] = await Promise.all([
        db.rpc("rp_access_state", { p_driver: row.driver_id }),
        db
          .from("rp_payment_orders")
          .select("plan")
          .eq("driver_id", row.driver_id)
          .eq("status", "paid")
          .order("paid_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      if (state.error) return null;
      return noticeFor(row, kind, state.data, last.data?.plan === "annual" ? "annual" : "monthly");
    })
  ).filter((n): n is Notice => n !== null);

  // Never the same notice twice (a second run, a retry).
  const sent = new Set<string>();
  // 100 ids per query keeps the request's address short.
  for (let i = 0; i < notices.length; i += 100) {
    const chunk = notices.slice(i, i + 100);
    const { data, error } = await db
      .from("rp_notifications")
      .select("user_id,title")
      .gte("created_at", new Date(windows.sentSince).toISOString())
      .in("user_id", chunk.map((n) => n.driver_id))
      .in("title", [...new Set(chunk.map((n) => n.title))]);
    if (error) throw new Error("No pudimos revisar los avisos enviados.");
    for (const r of data) sent.add(r.user_id + "|" + r.title);
  }
  const fresh = notices.filter((n) => !sent.has(n.driver_id + "|" + n.title));
  if (!fresh.length) return { expiring: 0, expired: 0, emailed: 0 };

  for (let i = 0; i < fresh.length; i += 500) {
    const { error } = await db.from("rp_notifications").insert(
      fresh.slice(i, i + 500).map((n) => ({
        user_id: n.driver_id,
        kind: "payment",
        title: n.title,
        body: n.body,
        href: n.href,
      })),
    );
    if (error) console.error("[cron] membership notices", error.message);
  }

  const addresses = await inBatches(fresh, PARALLEL, (n) => emailForUser(n.driver_id).catch(() => null));
  const emails = fresh
    .map((n, i) => {
      const to = addresses[i];
      if (!to) return null;
      const content = n.kind === "expiring" ? membershipExpiringEmail(n.valid_until) : membershipExpiredEmail(n.valid_until);
      return { to, ...content };
    })
    .filter((e): e is NonNullable<typeof e> => e !== null);
  let emailed = 0;
  for (let i = 0; i < emails.length; i += 100) {
    const batch = emails.slice(i, i + 100);
    if (await sendEmailBatch(batch)) emailed += batch.length;
  }
  return {
    expiring: fresh.filter((n) => n.kind === "expiring").length,
    expired: fresh.filter((n) => n.kind === "expired").length,
    emailed,
  };
}
