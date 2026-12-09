import { requireAdmin } from "@/lib/platform/data";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import AdminShell from "@/components/platform/AdminShell";
import {
  AdminPlatformView,
  PLATFORM_TABS,
  type PlatformTab,
  type SupportRow,
} from "@/components/platform/admin/PlatformView";
import { type Verification, platforms } from "@/lib/platform/types";
import {
  BUSINESS_VIEWS,
  BENEFIT_VIEWS,
  loadBusinessList,
  loadBenefitList,
  type BusinessView,
  type BenefitView,
} from "@/lib/platform/admin-catalog";
import { uuidSchema } from "@/lib/platform/validation";
import {
  ACCOUNT_VIEWS,
  loadAccountList,
  type AccountView,
} from "@/lib/platform/admin-accounts";
export const metadata = {
  title: "Plataforma · RidePerks Admin",
  robots: { index: false, follow: false },
};
// Comercios and Beneficios have their own loaders (admin-catalog.ts).
const TABLES = {
  verifications: "rp_verifications",
  support: "rp_support_requests",
} as const;
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    page?: string;
    q?: string;
    ver?: string;
    aviso?: string;
    comercio?: string;
  }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const tab: PlatformTab = (PLATFORM_TABS as readonly string[]).includes(
    params.tab || "",
  )
    ? (params.tab as PlatformTab)
    : "verifications";
  const page = Math.max(
    0,
    Math.min(10000, Number.parseInt(params.page || "0") || 0),
  );
  const db = getSupabaseAdmin();
  const search = (params.q || "").trim().slice(0, 100);
  const head = { count: "exact" as const, head: true };
  const counting = Promise.all([
    db.from("rp_verifications").select("id", head).eq("status", "pending"),
    db.from("rp_support_requests").select("id", head).eq("status", "open"),
    db.from("rp_profiles").select("id", head),
    db.from("rp_businesses").select("id", head).is("archived_at", null),
    db.from("rp_benefits").select("id", head).is("archived_at", null),
  ]);
  const tileCounts = async () => {
    const [verifications, support, drivers, businesses, benefits] = (
      await counting
    ).map((r) => r.count || 0);
    return { verifications, support, drivers, businesses, benefits };
  };

  if (tab === "businesses") {
    const view = (BUSINESS_VIEWS as readonly string[]).includes(params.ver || "")
      ? (params.ver as BusinessView)
      : "all";
    const [catalog, counts] = await Promise.all([
      loadBusinessList(view, search),
      tileCounts(),
    ]);
    return (
      <AdminShell>
        <AdminPlatformView
          tab={tab}
          counts={counts}
          page={0}
          total={catalog.list.length}
          search={search}
          catalog={{ kind: "businesses", view, notice: params.aviso, ...catalog }}
        />
      </AdminShell>
    );
  }
  if (tab === "benefits") {
    const view = (BENEFIT_VIEWS as readonly string[]).includes(params.ver || "")
      ? (params.ver as BenefitView)
      : "all";
    const shop = uuidSchema.safeParse(params.comercio).success
      ? params.comercio
      : undefined;
    const [catalog, counts] = await Promise.all([
      loadBenefitList(view, search, shop),
      tileCounts(),
    ]);
    return (
      <AdminShell>
        <AdminPlatformView
          tab={tab}
          counts={counts}
          page={0}
          total={catalog.list.length}
          search={search}
          catalog={{ kind: "benefits", view, notice: params.aviso, ...catalog }}
        />
      </AdminShell>
    );
  }

  if (tab === "drivers") {
    const view = (ACCOUNT_VIEWS as readonly string[]).includes(params.ver || "")
      ? (params.ver as AccountView)
      : "all";
    const [accounts, counts] = await Promise.all([
      loadAccountList(view, search, page),
      tileCounts(),
    ]);
    return (
      <AdminShell>
        <AdminPlatformView
          tab={tab}
          counts={counts}
          page={page}
          total={accounts.total}
          search={search}
          accounts={{ view, ...accounts }}
        />
      </AdminShell>
    );
  }

  const table = TABLES[tab];
  let query = db
    .from(table)
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(page * 50, page * 50 + 49);
  if (tab === "verifications") query = query.eq("status", "pending");
  if (tab === "support") query = query.eq("status", "open");
  const [result, counts] = await Promise.all([query, tileCounts()]);
  if (result.error)
    throw new Error(
      "No pudimos cargar la plataforma. Comprueba la migración de Supabase.",
    );

  const rows = result.data || [];
  let supportRows: SupportRow[] = [];
  if (tab === "support" && rows.length) {
    const people = await db
      .from("rp_profiles")
      .select("id,full_name,phone")
      .in(
        "id",
        rows.map((r) => r.driver_id),
      );
    const contacts = new Map(
      (people.data || []).map((person) => [person.id, person]),
    );
    supportRows = rows.map((r) => ({ ...r, contact: contacts.get(r.driver_id) }));
  }

  const verificationRows =
    tab === "verifications"
      ? await Promise.all(
          (rows as Verification[]).map(async (v) => {
            const [signed, p] = await Promise.all([
              db.storage
                .from("rp-verifications")
                .createSignedUrl(v.photo_path, 300),
              db
                .from("rp_profiles")
                .select("full_name,platform,phone")
                .eq("id", v.driver_id)
                .single(),
            ]);
            return {
              id: v.id,
              created_at: v.created_at,
              name: p.data?.full_name || "Conductor",
              phone: (p.data?.phone as string | null) ?? null,
              platform: p.data?.platform
                ? platforms[p.data.platform as keyof typeof platforms]
                : "Plataforma no indicada",
              url: signed.data?.signedUrl,
            };
          }),
        )
      : [];

  return (
    <AdminShell>
      <AdminPlatformView
        tab={tab}
        counts={counts}
        page={page}
        total={result.count || 0}
        search={search}
        support={supportRows}
        verifications={verificationRows}
      />
    </AdminShell>
  );
}
