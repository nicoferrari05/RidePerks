import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { allRows } from "./all-rows";
import { likePattern } from "./query-safety";
import type { Business, Benefit } from "./types";

// Data for Admin → Comercios and Beneficios (December 10, 2026): the lists
// with their filters, and the page of one business or one benefit. The
// admin reads everything with the service role; the PIN hash never leaves
// the server.

export const BUSINESS_VIEWS = ["all", "active", "paused", "test", "archived"] as const;
export type BusinessView = (typeof BUSINESS_VIEWS)[number];
export const BENEFIT_VIEWS = ["all", "active", "paused", "archived"] as const;
export type BenefitView = (typeof BENEFIT_VIEWS)[number];

const BUSINESS_ADMIN =
  "id,name,category,address,phone,description,is_active,is_test,owner_user_id,pin_set_at,hours,logo_path,photo_paths,latitude,longitude,branches,archived_at,created_at";

export type BusinessRow = Business & {
  benefits: number;
  live: number;
  owner_name: string | null;
};
export type BenefitRow = Benefit & { business_name: string };

export async function loadBusinessList(view: BusinessView, q: string) {
  const db = getSupabaseAdmin();
  const [shops, benefits] = await Promise.all([
    db.from("rp_businesses").select(BUSINESS_ADMIN).order("name").limit(1000),
    allRows((from, to) =>
      db
        .from("rp_benefits")
        .select("business_id,is_active,archived_at")
        .is("archived_at", null)
        .order("id")
        .range(from, to),
    ),
  ]);
  if (shops.error || benefits.error)
    throw new Error("No pudimos cargar los comercios.");
  const all = (shops.data || []) as unknown as Business[];
  const owners = all.map((b) => b.owner_user_id).filter(Boolean) as string[];
  const names = owners.length
    ? await db.from("rp_profiles").select("id,full_name").in("id", owners)
    : { data: [] as { id: string; full_name: string }[] };
  const ownerName = new Map((names.data || []).map((p) => [p.id, p.full_name]));
  const rows: BusinessRow[] = all.map((b) => {
    const mine = (benefits.data || []).filter((x) => x.business_id === b.id);
    return {
      ...b,
      benefits: mine.length,
      live: mine.filter((x) => x.is_active).length,
      owner_name: b.owner_user_id ? ownerName.get(b.owner_user_id) || "Sin nombre" : null,
    };
  });
  const counts: Record<BusinessView, number> = {
    all: rows.filter((b) => !b.archived_at).length,
    active: rows.filter((b) => !b.archived_at && b.is_active).length,
    paused: rows.filter((b) => !b.archived_at && !b.is_active).length,
    test: rows.filter((b) => !b.archived_at && b.is_test).length,
    archived: rows.filter((b) => b.archived_at).length,
  };
  const needle = q
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
  const plain = (s: string | null | undefined) =>
    (s || "")
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase();
  const list = rows
    .filter((b) =>
      view === "archived"
        ? b.archived_at
        : !b.archived_at &&
          (view === "all" ||
            (view === "active" && b.is_active) ||
            (view === "paused" && !b.is_active) ||
            (view === "test" && b.is_test)),
    )
    .filter(
      (b) =>
        !needle ||
        plain(b.name).includes(needle) ||
        plain(b.address).includes(needle) ||
        plain(b.owner_name).includes(needle),
    );
  return { list, counts };
}

export async function loadBenefitList(view: BenefitView, q: string, shop?: string) {
  const db = getSupabaseAdmin();
  let query = db
    .from("rp_benefits")
    .select("*, rp_businesses!inner(id,name,archived_at)")
    .order("created_at", { ascending: false })
    .limit(1000);
  if (shop) query = query.eq("business_id", shop);
  if (q) query = query.ilike("title", likePattern(q));
  const { data, error } = await query;
  if (error) throw new Error("No pudimos cargar los beneficios.");
  const rows = (data || []).map((b) => ({
    ...(b as unknown as Benefit),
    business_name: (b as unknown as { rp_businesses: { name: string } }).rp_businesses
      .name,
  })) as BenefitRow[];
  const counts: Record<BenefitView, number> = {
    all: rows.filter((b) => !b.archived_at).length,
    active: rows.filter((b) => !b.archived_at && b.is_active).length,
    paused: rows.filter((b) => !b.archived_at && !b.is_active).length,
    archived: rows.filter((b) => b.archived_at).length,
  };
  const list = rows.filter((b) =>
    view === "archived"
      ? b.archived_at
      : !b.archived_at &&
        (view === "all" ||
          (view === "active" && b.is_active) ||
          (view === "paused" && !b.is_active)),
  );
  return { list, counts };
}

/** A business account the admin can link, with what tells two apart. */
export type OwnerAccount = {
  id: string;
  full_name: string;
  phone: string;
  /** From the login: names and phones are typed by whoever signed up. */
  email: string | null;
  created_at: string;
  /** The businesses this account already runs. */
  runs: string[];
};

/** The login emails of these accounts (up to 10,000 accounts in all). */
async function loginEmails(ids: string[]) {
  const wanted = new Set(ids);
  const found = new Map<string, string>();
  for (let page = 1; page <= 10 && found.size < wanted.size; page++) {
    const { data, error } = await getSupabaseAdmin().auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (error) break;
    for (const u of data.users)
      if (u.email && wanted.has(u.id)) found.set(u.id, u.email);
    if (data.users.length < 1000) break;
  }
  return found;
}

/** Every open business account: one person can run several businesses. */
export async function loadOwnerAccounts(): Promise<OwnerAccount[]> {
  const db = getSupabaseAdmin();
  const [accounts, owners] = await Promise.all([
    db
      .from("rp_profiles")
      .select("id,full_name,phone,created_at")
      .eq("role", "business")
      .is("closed_at", null)
      .order("full_name")
      .limit(1000),
    db
      .from("rp_business_members")
      .select("user_id,rp_businesses!inner(name)")
      .eq("role", "owner")
      .eq("is_active", true)
      .limit(1000),
  ]);
  if (accounts.error || owners.error)
    throw new Error("No pudimos cargar las cuentas de comercio.");
  const runs = new Map<string, string[]>();
  for (const o of owners.data as unknown as { user_id: string; rp_businesses: { name: string } }[])
    runs.set(o.user_id, [...(runs.get(o.user_id) || []), o.rp_businesses.name]);
  const all = accounts.data || [];
  const emails = all.length ? await loginEmails(all.map((a) => a.id)) : new Map();
  return all.map((a) => ({
    id: a.id,
    full_name: a.full_name,
    phone: a.phone || "",
    email: emails.get(a.id) || null,
    created_at: a.created_at,
    runs: runs.get(a.id) || [],
  }));
}

/** Uses on record for a business and for each of its benefits. */
async function usesOf(column: "business_id" | "benefit_id", id: string) {
  const db = getSupabaseAdmin();
  const [count, last] = await Promise.all([
    db.from("rp_redemptions").select("id", { count: "exact", head: true }).eq(column, id),
    db
      .from("rp_redemptions")
      .select("redeemed_at")
      .eq(column, id)
      .order("redeemed_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  return { uses: count.count || 0, last: last.data?.redeemed_at || null };
}

export async function loadBusinessPage(id: string) {
  const db = getSupabaseAdmin();
  const shop = await db.from("rp_businesses").select(BUSINESS_ADMIN).eq("id", id).maybeSingle();
  if (shop.error) throw new Error("No pudimos cargar el comercio.");
  if (!shop.data) return null;
  const business = shop.data as unknown as Business;
  // Not waited for: it reads every login to show each account's email, and
  // only the owner picker needs it. A failure leaves the picker as it is.
  const accounts = loadOwnerAccounts();
  accounts.catch(() => {});
  const [benefits, usage, perBenefit, members] = await Promise.all([
    db
      .from("rp_benefits")
      .select("*")
      .eq("business_id", id)
      .order("created_at", { ascending: true }),
    usesOf("business_id", id),
    allRows((from, to) =>
      db.from("rp_redemptions").select("benefit_id").eq("business_id", id).order("id").range(from, to),
    ),
    db
      .from("rp_business_members")
      .select("user_id,role,created_at,rp_profiles!inner(full_name,phone)")
      .eq("business_id", id)
      .eq("is_active", true)
      .order("created_at"),
  ]);
  if (benefits.error) throw new Error("No pudimos cargar sus beneficios.");
  const usesByBenefit = new Map<string, number>();
  for (const r of perBenefit.data || [])
    usesByBenefit.set(r.benefit_id, (usesByBenefit.get(r.benefit_id) || 0) + 1);
  const all = (benefits.data || []) as Benefit[];
  const people = (members.data || []) as unknown as {
    user_id: string;
    role: "owner" | "staff";
    rp_profiles: { full_name: string; phone: string | null };
  }[];
  return {
    business,
    benefits: all
      .filter((b) => !b.archived_at)
      .map((b) => ({ ...b, uses: usesByBenefit.get(b.id) || 0 })),
    archivedBenefits: all.filter((b) => b.archived_at).length,
    uses: usage.uses,
    lastUse: usage.last,
    // The first contact opens the list.
    owners: people
      .filter((p) => p.role === "owner")
      .sort((a, b) => Number(b.user_id === business.owner_user_id) - Number(a.user_id === business.owner_user_id))
      .map((p) => ({ id: p.user_id, name: p.rp_profiles.full_name, phone: p.rp_profiles.phone })),
    staff: people.filter((p) => p.role === "staff").length,
    accounts,
  };
}

export async function loadBenefitPage(id: string) {
  const db = getSupabaseAdmin();
  const row = await db.from("rp_benefits").select("*").eq("id", id).maybeSingle();
  if (row.error) throw new Error("No pudimos cargar el beneficio.");
  if (!row.data) return null;
  const benefit = row.data as Benefit;
  const [shop, usage] = await Promise.all([
    db
      .from("rp_businesses")
      .select("id,name,archived_at,is_active")
      .eq("id", benefit.business_id)
      .maybeSingle(),
    usesOf("benefit_id", id),
  ]);
  return { benefit, business: shop.data, uses: usage.uses, lastUse: usage.last };
}

/** Businesses a benefit can belong to (not archived), for the selector. */
export async function loadBusinessOptions() {
  const { data, error } = await getSupabaseAdmin()
    .from("rp_businesses")
    .select("id,name,category")
    .is("archived_at", null)
    .order("name")
    .limit(1000);
  if (error) throw new Error("No pudimos cargar los comercios.");
  return data || [];
}
