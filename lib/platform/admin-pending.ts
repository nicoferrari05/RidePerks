import "server-only";
import { cache } from "react";
import { getSupabaseAdmin } from "@/lib/supabase-server";

// What waits for the admin, for the menu's numbers. Counted once per request,
// all at the same time; a count that fails says 0 instead of breaking the
// page around it.

export type Pending = { verifications: number; reviews: number; support: number };

export const loadPending = cache(async (): Promise<Pending> => {
  const count = async (table: string, status: string) => {
    try {
      const { count } = await getSupabaseAdmin()
        .from(table)
        .select("id", { count: "exact", head: true })
        .eq("status", status);
      return count || 0;
    } catch {
      return 0;
    }
  };
  const [verifications, support, revisions, changes, requests] = await Promise.all([
    count("rp_verifications", "pending"),
    count("rp_support_requests", "open"),
    count("rp_benefit_revisions", "pending"),
    count("rp_business_changes", "pending"),
    count("rp_benefit_requests", "pending"),
  ]);
  return { verifications, support, reviews: revisions + changes + requests };
});
