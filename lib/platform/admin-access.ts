import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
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
