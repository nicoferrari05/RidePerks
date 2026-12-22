import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { sendEmailBatch } from "@/lib/email";
import { unsubscribeUrls } from "@/lib/unsubscribe";
import { panamaMonth, recapEmail, summaryEmail, type Stats } from "@/lib/monthly-text";

// Monthly jobs, run by the daily cron (app/api/cron/daily):
//  * Driver of the month: on the 1st (Panama), the winner of the month that
//    just ended gets a month free (rp_pick_monthly_winner, which never picks
//    twice). Tried every day of the first week, in case the 1st fails.
//  * One monthly email per driver during days 1-7, a few dozen a day:
//    members who used a benefit get their own month ("Tu diciembre"), and
//    drivers without membership get what the members saved. Both share the
//    daily limit, the "resumen mensual" switch and the rp_summary_emails row
//    that says a driver already got that month's email.

const site = () => process.env.SITE_URL || "https://rideperks.app";
const FIRST_DAYS = 7;

export async function pickDriverOfTheMonth(now = new Date()) {
  const { day, lastMonth } = panamaMonth(now);
  if (day > FIRST_DAYS) return null;
  const { data, error } = await getSupabaseAdmin().rpc("rp_pick_monthly_winner", {
    p_month: lastMonth,
  });
  if (error) throw new Error("rp_pick_monthly_winner: " + error.message);
  return data as { driver_id: string; points: number; new: boolean } | null;
}

type Person = { driver_id: string; full_name: string; email: string };
type Mail = { subject: string; text: string; html: string };

/**
 * Sends one month's emails. Each driver is marked before sending, so a cron
 * run twice at once (or a failed write) can't email anyone twice; the mark
 * goes away if the send fails, and the next day tries again.
 */
async function sendOnce<P extends Person>(people: P[], month: string, write: (p: P, stopUrl: string) => Mail) {
  if (!people.length) return 0;
  const emails = people.map((p) => {
    const stop = unsubscribeUrls(site(), p.driver_id);
    return {
      to: p.email,
      ...write(p, stop.page),
      headers: {
        "List-Unsubscribe": "<" + stop.oneClick + ">",
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    };
  });
  const sent = () => getSupabaseAdmin().from("rp_summary_emails");
  const marked = await sent().insert(people.map((p) => ({ driver_id: p.driver_id, month })));
  if (marked.error) throw new Error("rp_summary_emails: " + marked.error.message);
  if (await sendEmailBatch(emails)) return people.length;
  const undone = await sent().delete().eq("month", month).in("driver_id", people.map((p) => p.driver_id));
  if (undone.error) throw new Error("rp_summary_emails: " + undone.error.message);
  return 0;
}

/** Members' own month. Never stops the other email: a failed read is logged. */
async function sendMemberRecaps(month: string, limit: number) {
  const { data, error } = await getSupabaseAdmin().rpc("rp_recap_recipients", { p_month: month, p_limit: limit });
  if (error) {
    // Not in the database yet (202612220001_member_recap.sql): nothing to do.
    if (error.code === "PGRST202" || error.code === "42883")
      console.info("[monthly] member recap skipped: rp_recap_recipients isn't in the database yet");
    else console.error("[monthly] rp_recap_recipients:", error.message);
    return 0;
  }
  const members = (data || []) as (Person & { uses: number; saved: number | string; favorite: string | null })[];
  return sendOnce(members, month, (p, stopUrl) =>
    recapEmail(p.full_name, month, { uses: p.uses, saved: Number(p.saved), favorite: p.favorite }, stopUrl, site()),
  );
}

/** Both monthly emails, members first. Returns how many went out today. */
export async function sendMonthlySummaries(now = new Date()) {
  const { day, lastMonth } = panamaMonth(now);
  if (day > FIRST_DAYS) return 0;
  const db = getSupabaseAdmin();
  const live = await db.from("rp_settings").select("value").eq("key", "catalog_live").maybeSingle();
  if (live.data?.value !== true) return 0;
  const limit = Math.min(Math.max(Number(process.env.MONTHLY_SUMMARY_DAILY_LIMIT) || 80, 0), 100);
  const recaps = await sendMemberRecaps(lastMonth, limit);
  if (recaps >= limit) return recaps;
  const stats = await db.rpc("rp_monthly_stats", { p_month: lastMonth });
  if (stats.error) throw new Error("rp_monthly_stats: " + stats.error.message);
  const s = stats.data as Stats;
  s.saved = Number(s.saved);
  if (!s.benefits) return recaps;
  const people = await db.rpc("rp_summary_recipients", { p_month: lastMonth, p_limit: limit - recaps });
  if (people.error) throw new Error("rp_summary_recipients: " + people.error.message);
  return (
    recaps +
    (await sendOnce((people.data || []) as Person[], lastMonth, (p, stopUrl) =>
      summaryEmail(p.full_name, lastMonth, s, stopUrl, site()),
    ))
  );
}
