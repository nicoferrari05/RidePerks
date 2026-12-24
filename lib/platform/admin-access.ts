import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { inBatches } from "./membership-notice-rules";
import { filterWord } from "./query-safety";
import type { Profile } from "./types";

// Admin → Membresías: find a driver, and what access they have and why.

export async function searchDrivers(q: string) {
  let query = getSupabaseAdmin()
    .from("rp_profiles")
    .select("id,full_name,phone,platform,status")
    .eq("role", "driver")
    .is("closed_at", null)
    .order("created_at", { ascending: false })
    .limit(20);
  if (filterWord(q))
    query = query.or(`full_name.ilike.%${filterWord(q)}%,phone.ilike.%${filterWord(q)}%`);
  const { data, error } = await query;
  if (error) throw new Error("No pudimos cargar los conductores.");
  return data as Pick<Profile, "id" | "full_name" | "phone" | "platform" | "status">[];
}

export type Renewal = { id: string; name: string; phone: string | null; until: string; ended: boolean };
const DAY = 86400000;

/**
 * Who to write to: paid memberships that end within a week, soonest first,
 * then the ones that ended in the last month and haven't come back. Yappy
 * charges nothing by itself, so a message is often what keeps a driver.
 */
export async function loadRenewals(now = Date.now()): Promise<Renewal[]> {
  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from("rp_memberships")
    .select("driver_id,valid_until,rp_profiles!inner(full_name,phone,closed_at)")
    .is("rp_profiles.closed_at", null)
    .neq("rp_profiles.status", "suspended")
    .gte("valid_until", new Date(now - 30 * DAY).toISOString())
    .lt("valid_until", new Date(now + 7 * DAY).toISOString())
    .order("valid_until", { ascending: false })
    .limit(200);
  if (error) throw new Error("No pudimos cargar las renovaciones.");
  const rows = data as unknown as {
    driver_id: string;
    valid_until: string;
    rp_profiles: { full_name: string; phone: string | null };
  }[];
  const list = await inBatches(rows, 8, async (r): Promise<Renewal | null> => {
    const { data: state } = await db.rpc("rp_access_state", { p_driver: r.driver_id });
    const ended = Date.parse(r.valid_until) <= now;
    // Blocked, permanent, or with other time that runs longer: nothing to renew.
    if (!state || state.status !== "enabled" || state.lifetime || (ended && state.has_access)) return null;
    if (state.valid_until && Date.parse(state.valid_until) > now + 7 * DAY) return null;
    return { id: r.driver_id, name: r.rp_profiles.full_name || "Cuenta sin nombre", phone: r.rp_profiles.phone, until: state.valid_until ?? r.valid_until, ended };
  });
  const good = list.filter((r): r is Renewal => r !== null);
  const byEnd = (a: Renewal, b: Renewal) => Date.parse(a.until) - Date.parse(b.until);
  return [...good.filter((r) => !r.ended).sort(byEnd), ...good.filter((r) => r.ended).sort((a, b) => byEnd(b, a))];
}

type Grant = { id: string; kind: string; ends_at: string | null; lifetime: boolean; reason: string };
type Event = {
  id: number;
  action: string;
  detail: { kind?: string; reason?: string };
  created_at: string;
  rp_profiles: { full_name: string } | null;
};

export async function loadAccess(id: string) {
  const db = getSupabaseAdmin();
  const now = Date.now();
  const [person, access, grants, paid, events] = await Promise.all([
    db
      .from("rp_profiles")
      .select("id,full_name")
      .eq("id", id)
      .eq("role", "driver")
      .is("closed_at", null)
      .maybeSingle(),
    db.rpc("rp_access_state", { p_driver: id }),
    db
      .from("rp_access_grants")
      .select("id,kind,ends_at,lifetime,reason")
      .eq("driver_id", id)
      .eq("status", "active")
      .or("lifetime.eq.true,ends_at.gt." + new Date(now).toISOString())
      .order("created_at", { ascending: false }),
    db.from("rp_memberships").select("valid_until").eq("driver_id", id).maybeSingle(),
    db
      .from("rp_admin_audit")
      .select("id,action,detail,created_at,rp_profiles!actor_id(full_name)")
      .eq("subject_id", id)
      .like("action", "access.%")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  if (person.error) throw new Error("No pudimos consultar el acceso.");
  if (!person.data) return null;
  if (access.error || grants.error || paid.error || events.error)
    throw new Error("No pudimos consultar el acceso.");
  return {
    now,
    person: person.data as { id: string; full_name: string },
    access: access.data as { status?: string; lifetime?: boolean; valid_until?: string | null } | null,
    paidUntil: (paid.data?.valid_until as string | undefined) ?? null,
    grants: grants.data as Grant[],
    events: events.data as unknown as Event[],
  };
}
