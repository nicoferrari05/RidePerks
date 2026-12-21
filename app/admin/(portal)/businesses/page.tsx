import { requireAdmin } from "@/lib/platform/data";
import { BUSINESS_VIEWS, loadBusinessList } from "@/lib/platform/admin-catalog";
import { searchText, viewIn } from "@/lib/platform/admin-params";
import { BusinessListView } from "@/components/platform/admin/CatalogViews";

export const metadata = {
  title: "Comercios · RidePerks Admin",
  robots: { index: false, follow: false },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; ver?: string; aviso?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const view = viewIn(BUSINESS_VIEWS, params.ver);
  const q = searchText(params.q);
  const catalog = await loadBusinessList(view, q);
  return <BusinessListView view={view} q={q} notice={params.aviso} {...catalog} />;
}
