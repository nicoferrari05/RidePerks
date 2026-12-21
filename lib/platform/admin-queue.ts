import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { sinceLabel } from "./admin-text";
import { platforms } from "./types";

// Data for the admin's to-do screens: Verificaciones, Revisiones and Ayuda.
// Everything a screen needs is asked for at once, never row by row.

export const QUEUE_PAGE = 30;

export type VerificationRow = {
  id: string;
  driver: string;
  name: string;
  phone: string | null;
  platform: string;
  /** "hace 3 días" */
  since: string;
  /** Signed for 15 minutes; null when the picture no longer exists. */
  url: string | null;
  /** Can't be reviewed, only removed (or the account reactivated first). */
  account: "open" | "suspended" | "closed";
};

type Person = {
  id: string;
  full_name: string;
  phone: string | null;
  platform: string | null;
  status: string;
  closed_at: string | null;
};

export async function loadVerifications(page: number) {
  const db = getSupabaseAdmin();
  const { data, count, error } = await db
    .from("rp_verifications")
    .select(
      "id,driver_id,photo_path,created_at,rp_profiles!inner(id,full_name,phone,platform,status,closed_at)",
      { count: "exact" },
    )
    .eq("status", "pending")
    // Whoever has waited longest goes first.
    .order("created_at", { ascending: true })
    .range(page * QUEUE_PAGE, page * QUEUE_PAGE + QUEUE_PAGE - 1);
  if (error) throw new Error("No pudimos cargar las verificaciones.");
  const rows = data || [];
  const now = Date.now();
  const paths = rows.map((v) => v.photo_path as string).filter((p) => p !== "deleted");
  // Signed in one call. If Storage is down the list still opens, saying the
  // pictures don't load.
  const signed = paths.length
    ? await db.storage.from("rp-verifications").createSignedUrls(paths, 900)
    : null;
  const urls = new Map(
    (signed?.data || []).filter((s) => !s.error).map((s) => [s.path, s.signedUrl]),
  );
  return {
    total: count || 0,
    list: rows.map((v): VerificationRow => {
      const p = v.rp_profiles as unknown as Person;
      return {
        id: v.id,
        driver: p.id,
        name: p.closed_at ? "Cuenta eliminada" : p.full_name || "Conductor sin nombre",
        phone: p.phone,
        platform: p.platform
          ? platforms[p.platform as keyof typeof platforms] || p.platform
          : "Sin plataforma",
        since: sinceLabel(v.created_at, now),
        url: urls.get(v.photo_path) || null,
        account: p.closed_at ? "closed" : p.status === "suspended" ? "suspended" : "open",
      };
    }),
  };
}

export type SupportRow = {
  id: string;
  topic: string;
  message: string;
  driver_id: string;
  created_at: string;
  resolved_at: string | null;
  /** "hace 3 días": since it came, or since it was attended. */
  since: string;
  contact: { full_name: string; phone: string | null; closed_at: string | null } | null;
};

export async function loadSupport(open: boolean, page: number) {
  const { data, count, error } = await getSupabaseAdmin()
    .from("rp_support_requests")
    .select(
      "id,topic,message,driver_id,created_at,resolved_at,rp_profiles(full_name,phone,closed_at)",
      { count: "exact" },
    )
    .eq("status", open ? "open" : "resolved")
    .order(open ? "created_at" : "resolved_at", { ascending: open, nullsFirst: false })
    .range(page * QUEUE_PAGE, page * QUEUE_PAGE + QUEUE_PAGE - 1);
  if (error) throw new Error("No pudimos cargar los mensajes.");
  const now = Date.now();
  return {
    total: count || 0,
    list: (data || []).map(({ rp_profiles, ...r }) => ({
      ...r,
      since: sinceLabel((open ? null : r.resolved_at) || r.created_at, now),
      contact: rp_profiles as unknown as SupportRow["contact"],
    })) as SupportRow[],
  };
}

export async function loadReviews() {
  const db = getSupabaseAdmin();
  const waiting = (table: string, columns: string) =>
    db.from(table).select(columns).eq("status", "pending").order("created_at").limit(50);
  const [benefits, changes, requests] = await Promise.all([
    waiting(
      "rp_benefit_revisions",
      "id,business_id,benefit_id,payload,created_at,rp_businesses(name),rp_benefits(title,discount_label,description,terms,category,monthly_limit,valid_from,valid_until,savings_kind,savings_amount,regular_price,special_price,savings_percent,savings_cap)",
    ),
    waiting(
      "rp_business_changes",
      "id,business_id,payload,created_at,rp_businesses(name,address,category)",
    ),
    // Pause, reactivation and removal requests (migration 202612120001).
    waiting(
      "rp_benefit_requests",
      "id,business_id,benefit_title,action,created_at,rp_businesses(name),rp_benefits(discount_label,admin_paused)",
    ),
  ]);
  if (benefits.error || changes.error || requests.error)
    throw new Error("No pudimos cargar las revisiones.");
  return {
    benefits: benefits.data as unknown as BenefitProposal[],
    changes: changes.data as unknown as BusinessChange[],
    requests: requests.data as unknown as BenefitRequest[],
  };
}

type Values = Record<string, string | number | null | undefined>;
type FromBusiness = { id: string; business_id: string; created_at: string };
export type BenefitProposal = FromBusiness & {
  benefit_id: string | null;
  payload: Values;
  rp_businesses: { name: string };
  /** What is published today, when the proposal changes a benefit. */
  rp_benefits: Values | null;
};
export type BusinessChange = FromBusiness & {
  payload: { name: string; address: string; category: string };
  rp_businesses: { name: string; address: string; category: string };
};
export type BenefitRequest = FromBusiness & {
  benefit_title: string;
  action: "pause" | "resume" | "remove";
  rp_businesses: { name: string };
  rp_benefits: { discount_label: string; admin_paused: boolean } | null;
};
