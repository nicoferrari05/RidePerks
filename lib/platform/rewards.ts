import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { allRows } from "./all-rows";
import type { Profile } from "./types";

// RidePerks Rewards (supabase/migrations/202612030001_rewards.sql): one
// loader for the web's /driver/rewards and the app's Recompensas, so both
// show the same numbers. The rules live in the database (latest:
// 202612040001_rewards_rules.sql); the copies here are only for the screens.
// Change both together, and the Recompensas section of app/terminos.

export const REDEEM_OPTIONS = [
  { days: 7, cost: 500 },
  { days: 30, cost: 2000 },
] as const;

export const EARN_RULES = [
  { label: "Cada beneficio que usas", points: "5", note: "Hasta 2 al día." },
  { label: "Cada mes que pagas", points: "25", note: "300 con el plan anual." },
  {
    label: "Cada conductor que invitas",
    points: "100",
    note: "Cuando hace su primer pago. Además ganas un mes gratis.",
  },
  { label: "Retos del mes", points: "Varía", note: "Cada reto dice cuánto da." },
] as const;

export const REASONS: Record<string, string> = {
  benefit: "Usaste un beneficio",
  renewal: "Pagaste tu membresía",
  referral: "Invitaste a un conductor",
  challenge: "Completaste un reto",
  redeem: "Canjeaste días gratis",
};

export type Challenge = {
  id: string;
  title: string;
  description: string;
  target: number;
  progress: number;
  points: number;
  ends_on: string;
  done: boolean;
};

export type RewardsData = {
  code: string;
  link: string;
  balance: number;
  monthPoints: number;
  referred: number;
  referredPaid: number;
  /** A code can still be added: nobody invited them and they haven't paid. */
  canAddCode: boolean;
  showInRanking: boolean;
  history: { points: number; reason: string; created_at: string }[];
  challenges: Challenge[];
  /** Last month's driver of the month; name only if they opted in. */
  winner: { month: string; name: string | null; you: boolean; points: number } | null;
  /** Free days can't be redeemed while access is free or permanent. */
  canRedeem: boolean;
};

const site = () => process.env.SITE_URL || "https://rideperks.app";

/** "Ana María Pérez" → "Ana P." (how the driver of the month is shown). */
export function publicName(fullName: string) {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  if (words.length === 1) return words[0];
  return words[0] + " " + words[words.length - 1][0].toUpperCase() + ".";
}

export async function rewardsData(p: Profile): Promise<RewardsData> {
  const db = getSupabaseAdmin();
  const [code, summary, state, winner] = await Promise.all([
    db.rpc("rp_referral_code", { p_driver: p.id }),
    db.rpc("rp_rewards_summary", { p_driver: p.id }),
    db.rpc("rp_access_state", { p_driver: p.id }),
    db
      .from("rp_monthly_winners")
      .select("month,points,driver_id,rp_profiles(full_name,show_in_ranking,closed_at)")
      .order("month", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (code.error || summary.error || state.error)
    throw new Error("No pudimos cargar tus recompensas. Intenta nuevamente.");
  const s = summary.data as {
    balance: number;
    month_points: number;
    referred: number;
    referred_paid: number;
    invited_by: boolean;
    has_paid: boolean;
    show_in_ranking: boolean;
    history: RewardsData["history"];
    challenges: Challenge[];
  };
  const w = winner.data as
    | {
        month: string;
        points: number;
        driver_id: string;
        rp_profiles: { full_name: string; show_in_ranking: boolean; closed_at: string | null } | null;
      }
    | null;
  const person = w?.rp_profiles;
  return {
    code: code.data as string,
    link: site() + "/r/" + code.data,
    balance: Number(s.balance),
    monthPoints: Number(s.month_points),
    referred: Number(s.referred),
    referredPaid: Number(s.referred_paid),
    canAddCode: !s.invited_by && !s.has_paid,
    showInRanking: Boolean(s.show_in_ranking),
    history: s.history.map((h) => ({ ...h, points: Number(h.points) })),
    challenges: s.challenges,
    winner: w
      ? {
          month: w.month,
          points: w.points,
          you: w.driver_id === p.id,
          name:
            person && person.show_in_ranking && !person.closed_at
              ? publicName(person.full_name)
              : null,
        }
      : null,
    canRedeem: !state.data?.free && !state.data?.lifetime,
  };
}

/** Points balance for the dashboard and the account menu. */
export async function pointsBalance(driverId: string) {
  const db = getSupabaseAdmin();
  const { data, error } = await allRows((from, to) =>
    db.from("rp_points").select("points").eq("driver_id", driverId).order("id").range(from, to),
  );
  if (error) return null;
  return data.reduce((sum, r) => sum + Number(r.points), 0);
}

/**
 * The invitation code typed at sign-up: null when it's empty, the clean code
 * when it exists, or an error message.
 */
export async function checkReferralCode(raw: unknown) {
  const code = typeof raw === "string" ? raw.toUpperCase().replace(/[^A-Z0-9]/g, "") : "";
  if (!code) return { code: null };
  if (!/^[A-Z2-9]{6}$/.test(code))
    return { error: "Ese código de invitación no existe. Revísalo o déjalo vacío." };
  const { data, error } = await getSupabaseAdmin()
    .from("rp_referral_codes")
    .select("code")
    .eq("code", code)
    .maybeSingle();
  if (error) return { error: "No pudimos revisar el código de invitación. Intenta nuevamente." };
  if (!data) return { error: "Ese código de invitación no existe. Revísalo o déjalo vacío." };
  return { code };
}
