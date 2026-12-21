import { requireAdmin } from "@/lib/platform/data";
import { BENEFIT_VIEWS, loadBenefitList } from "@/lib/platform/admin-catalog";
import { searchText, viewIn } from "@/lib/platform/admin-params";
import { uuidSchema } from "@/lib/platform/validation";
import { BenefitListView } from "@/components/platform/admin/CatalogViews";

export const metadata = {
  title: "Beneficios · RidePerks Admin",
  robots: { index: false, follow: false },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; ver?: string; aviso?: string; comercio?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const view = viewIn(BENEFIT_VIEWS, params.ver);
  const q = searchText(params.q);
  const shop = uuidSchema.safeParse(params.comercio);
  const catalog = await loadBenefitList(view, q, shop.success ? shop.data : undefined);
  return <BenefitListView view={view} q={q} notice={params.aviso} {...catalog} />;
}
