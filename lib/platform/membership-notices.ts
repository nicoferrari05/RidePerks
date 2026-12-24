import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import {
  emailForUser,
  membershipExpiredEmail,
  membershipExpiringEmail,
  membershipLapsedEmail,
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
//   week      it ended a week ago, and they haven't come back
//   month     a month ago; the last one
//
// Each says what they have already saved, or the free days their points buy.
// The emails of the last two follow the "resumen mensual" switch in Cuenta.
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
        .select("driver_id,valid_until,rp_profiles!inner(status,closed_at)")
        // Nobody suspended or gone is asked to renew.
        .is("rp_profiles.closed_at", null)
        .neq("rp_profiles.status", "suspended")
        .gte("valid_until", new Date(from).toISOString())
        .lt("valid_until", new Date(until).toISOString())
        .order("driver_id")
        .range(start, end),
    );
  const kinds = ["expiring", "expired", "week", "month"] as const;
  const lists = await Promise.all(kinds.map((kind) => window(windows[kind])));
  if (lists.some((l) => l.error)) throw new Error("No pudimos leer las membresías.");
  const due = lists.flatMap((l, i) => (l.data as Due[]).map((row) => ({ row, kind: kinds[i] })));
  const none = { expiring: 0, expired: 0, lapsed: 0, emailed: 0 };
  if (!due.length) return none;

  const notices = (
    await inBatches(due, PARALLEL, async ({ row, kind }) => {
      const [state, last, savings, points] = await Promise.all([
        db.rpc("rp_access_state", { p_driver: row.driver_id }),
        db
          .from("rp_payment_orders")
          .select("plan")
          .eq("driver_id", row.driver_id)
          .eq("status", "paid")
          .order("paid_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        // Without these two the notice still goes, only plainer.
        db.rpc("rp_driver_savings", { p_driver: row.driver_id }),
        kind === "week" || kind === "month"
          ? db.from("rp_points").select("points").eq("driver_id", row.driver_id).limit(1000)
          : null,
      ]);
      if (state.error) return null;
      return noticeFor(row, kind, state.data, last.data?.plan === "annual" ? "annual" : "monthly", {
        saved: Number((savings.data as { total?: number | string } | null)?.total ?? 0) || 0,
        points: (points?.data ?? []).reduce((sum, r) => sum + r.points, 0),
      });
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
  if (!fresh.length) return none;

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

  const later = fresh.filter((n) => n.kind === "week" || n.kind === "month").map((n) => n.driver_id);
  const noEmails = new Set<string>();
  for (let i = 0; i < later.length; i += 100) {
    const off = await db.from("rp_profiles").select("id").in("id", later.slice(i, i + 100)).eq("summary_email", false);
    // Not sure who turned them off: nobody in this group gets one.
    if (off.error) later.slice(i, i + 100).forEach((id) => noEmails.add(id));
    else off.data.forEach((r) => noEmails.add(r.id));
  }
  const addresses = await inBatches(fresh, PARALLEL, async (n) =>
    noEmails.has(n.driver_id) ? null : emailForUser(n.driver_id).catch(() => null),
  );
  const emails = fresh
    .map((n, i) => {
      const to = addresses[i];
      if (!to) return null;
      const content =
        n.kind === "expiring"
          ? membershipExpiringEmail(n.valid_until, n.body)
          : n.kind === "expired"
            ? membershipExpiredEmail(n.valid_until, n.body)
            : membershipLapsedEmail(n);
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
    lapsed: later.length,
    emailed,
  };
}
