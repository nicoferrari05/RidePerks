import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { allRows } from "./all-rows";
import { filterWord } from "./query-safety";
import type { Profile } from "./types";

// Admin → Cuentas (December 10, 2026): a list with search and filters, and
// one page per account with everything about it and its actions.

export const ACCOUNT_VIEWS = [
  "all",
  "pending",
  "verified",
  "suspended",
  "business",
  "closed",
] as const;
export type AccountView = (typeof ACCOUNT_VIEWS)[number];

const PAGE = 50;

/** What each filter means, as plain column conditions. */
function viewRule(view: AccountView): {
  closed: boolean;
  role?: string;
  statuses?: string[];
} {
  if (view === "closed") return { closed: true };
  if (view === "business") return { closed: false, role: "business" };
  if (view === "pending")
    return { closed: false, role: "driver", statuses: ["pending", "rejected"] };
  if (view === "verified") return { closed: false, role: "driver", statuses: ["verified"] };
  if (view === "suspended") return { closed: false, statuses: ["suspended"] };
  return { closed: false };
}

async function countView(view: AccountView) {
  const rule = viewRule(view);
  let q = getSupabaseAdmin().from("rp_profiles").select("id", { count: "exact", head: true });
  q = rule.closed ? q.not("closed_at", "is", null) : q.is("closed_at", null);
  if (rule.role) q = q.eq("role", rule.role);
  if (rule.statuses) q = q.in("status", rule.statuses);
  const { count } = await q;
  return count || 0;
}

export async function loadAccountList(view: AccountView, q: string, page: number) {
  const rule = viewRule(view);
  let list = getSupabaseAdmin()
    .from("rp_profiles")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(page * PAGE, page * PAGE + PAGE - 1);
  list = rule.closed ? list.not("closed_at", "is", null) : list.is("closed_at", null);
  if (rule.role) list = list.eq("role", rule.role);
  if (rule.statuses) list = list.in("status", rule.statuses);
  if (q)
    list = /^[0-9a-f-]{36}$/i.test(q)
      ? list.eq("id", q)
      : list.or(`full_name.ilike.%${filterWord(q)}%,phone.ilike.%${filterWord(q)}%`);
  const [rows, counts] = await Promise.all([list, Promise.all(ACCOUNT_VIEWS.map(countView))]);
  if (rows.error) throw new Error("No pudimos cargar las cuentas.");
  return {
    list: (rows.data || []) as Profile[],
    total: rows.count || 0,
    counts: Object.fromEntries(ACCOUNT_VIEWS.map((v, i) => [v, counts[i]])) as Record<
      AccountView,
      number
    >,
  };
}

export async function loadAccountPage(id: string) {
  const db = getSupabaseAdmin();
  const row = await db.from("rp_profiles").select("*").eq("id", id).maybeSingle();
  if (row.error) throw new Error("No pudimos cargar la cuenta.");
  if (!row.data) return null;
  const profile = row.data as Profile;
  const driver = profile.role === "driver";
  const [auth, access, paid, uses, payments, owned, member, verification] =
    await Promise.all([
      db.auth.admin.getUserById(id),
      driver ? db.rpc("rp_access_state", { p_driver: id }) : null,
      driver
        ? db.from("rp_memberships").select("valid_until").eq("driver_id", id).maybeSingle()
        : null,
      driver
        ? allRows((from, to) =>
            db
              .from("rp_redemptions")
              .select("savings_amount")
              .eq("driver_id", id)
              .order("id")
              .range(from, to),
          )
        : null,
      driver
        ? db
            .from("rp_payment_orders")
            .select("id", { count: "exact", head: true })
            .eq("driver_id", id)
            .eq("status", "paid")
        : null,
      driver
        ? null
        : db.from("rp_businesses").select("id,name,archived_at").eq("owner_user_id", id),
      driver
        ? null
        : db
            .from("rp_business_members")
            .select("role,rp_businesses!inner(id,name)")
            .eq("user_id", id)
            .eq("is_active", true)
            .eq("role", "staff"),
      driver
        ? db
            .from("rp_verifications")
            .select("status,created_at,admin_notes")
            .eq("driver_id", id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle()
        : null,
    ]);
  const redemptions = (uses?.data || []) as { savings_amount: number | null }[];
  return {
    profile,
    email: auth.data?.user?.email || null,
    lastSignIn: auth.data?.user?.last_sign_in_at || null,
    access: (access?.data || null) as {
      status?: string;
      lifetime?: boolean;
      valid_until?: string | null;
    } | null,
    paidUntil: (paid?.data?.valid_until as string | undefined) || null,
    uses: redemptions.length,
    saved: redemptions.reduce((sum, r) => sum + Number(r.savings_amount || 0), 0),
    payments: payments?.count || 0,
    businesses: [
      ...((owned?.data || []) as { id: string; name: string; archived_at: string | null }[])
        .filter((b) => !b.archived_at)
        .map((b) => ({ id: b.id, name: b.name, role: "Responsable" })),
      ...(
        (member?.data || []) as unknown as { rp_businesses: { id: string; name: string } }[]
      ).map((m) => ({ ...m.rp_businesses, role: "Personal" })),
    ],
    verification: (verification?.data || null) as {
      status: string;
      created_at: string;
      admin_notes: string | null;
    } | null,
  };
}
