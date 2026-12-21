import "server-only";
import { cache } from "react";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { currentProfile } from "./data";

/**
 * Who is behind this browser's admin session. `linked` once their personal
 * account is an administrator: approvals, manual credits, announcements,
 * expenses and access changes need it, and are recorded under that name.
 */
export const adminIdentity = cache(async () => {
  const me = await currentProfile();
  if (!me) return { id: null, name: null, linked: false };
  const { data } = await getSupabaseAdmin()
    .from("rp_admin_users")
    .select("user_id")
    .eq("user_id", me.id)
    .eq("is_active", true)
    .maybeSingle();
  return { id: me.id, name: me.full_name || "Tu cuenta", linked: Boolean(data) };
});

/**
 * The administrator to name in the audit log when this browser has one. For
 * actions the admin password alone allows (deleting, pausing), which are
 * recorded with or without a name.
 */
export async function auditActor(): Promise<string | null> {
  const identity = await adminIdentity();
  return identity.linked ? identity.id : null;
}
