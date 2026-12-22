import "server-only";
import * as Sentry from "@sentry/nextjs";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { auditActor } from "./admin-identity";

/**
 * Notes an admin's action in rp_admin_audit: what, on whom, and which
 * administrator, when this browser has one linked. Called once the change is
 * done, so a failure here is reported and never undoes or hides it. Never
 * pass a PIN, a password or a driver's own words in `detail`.
 */
export async function recordAdmin(
  action: string,
  subject: string | null,
  detail: Record<string, unknown> = {},
) {
  const { error } = await getSupabaseAdmin()
    .from("rp_admin_audit")
    .insert({ action, subject_id: subject, detail, actor_id: await auditActor() });
  if (error)
    Sentry.captureException(new Error("Admin action not recorded: " + action), {
      tags: { area: "admin", problem: "audit" },
      extra: { code: error.code },
    });
}
