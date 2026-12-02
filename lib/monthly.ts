import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { sendEmailBatch } from "@/lib/email";
import { unsubscribeUrls } from "@/lib/unsubscribe";
import { panamaMonth, summaryEmail, type Stats } from "@/lib/monthly-text";

// Monthly jobs, run by the daily cron (app/api/cron/daily):
//  * Driver of the month: on the 1st (Panama), the winner of the month that
//    just ended gets a month free (rp_pick_monthly_winner).
//  * "Lo que te pierdes": during days 1-7, drivers without membership get
//    one email with what members saved the month before, a few dozen a day.

const site = () => process.env.SITE_URL || "https://rideperks.app";
const SUMMARY_DAYS = 7;

export async function pickDriverOfTheMonth(now = new Date()) {
  const { day, lastMonth } = panamaMonth(now);
  if (day !== 1) return null;
  const { data, error } = await getSupabaseAdmin().rpc("rp_pick_monthly_winner", {
    p_month: lastMonth,
  });
  if (error) throw new Error("rp_pick_monthly_winner: " + error.message);
  return data as { driver_id: string; points: number; new: boolean } | null;
}

export async function sendMonthlySummaries(now = new Date()) {
  const { day, lastMonth } = panamaMonth(now);
  if (day > SUMMARY_DAYS) return 0;
  const db = getSupabaseAdmin();
  const live = await db.from("rp_settings").select("value").eq("key", "catalog_live").maybeSingle();
  if (live.data?.value !== true) return 0;
  const stats = await db.rpc("rp_monthly_stats", { p_month: lastMonth });
  if (stats.error) throw new Error("rp_monthly_stats: " + stats.error.message);
  const s = stats.data as Stats;
  s.saved = Number(s.saved);
  if (!s.benefits) return 0;
  const limit = Math.min(Math.max(Number(process.env.MONTHLY_SUMMARY_DAILY_LIMIT) || 80, 0), 100);
  const people = await db.rpc("rp_summary_recipients", { p_month: lastMonth, p_limit: limit });
  if (people.error) throw new Error("rp_summary_recipients: " + people.error.message);
  const list = (people.data || []) as { driver_id: string; full_name: string; email: string }[];
  if (!list.length) return 0;
  const emails = list.map((p) => {
    const stop = unsubscribeUrls(site(), p.driver_id);
    return {
      to: p.email,
      ...summaryEmail(p.full_name, lastMonth, s, stop.page, site()),
      headers: {
        "List-Unsubscribe": "<" + stop.oneClick + ">",
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    };
  });
  if (!(await sendEmailBatch(emails))) return 0;
  const marked = await db
    .from("rp_summary_emails")
    .insert(list.map((p) => ({ driver_id: p.driver_id, month: lastMonth })));
  if (marked.error) throw new Error("rp_summary_emails: " + marked.error.message);
  return list.length;
}
