import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/platform/data";
import { ACCOUNT_VIEWS, loadAccountList } from "@/lib/platform/admin-accounts";
import { listHref, pageNumber, searchText, viewIn } from "@/lib/platform/admin-params";
import { AccountListView } from "@/components/platform/admin/AccountViews";

export const metadata = {
  title: "Cuentas · RidePerks Admin",
  robots: { index: false, follow: false },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; ver?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const view = viewIn(ACCOUNT_VIEWS, params.ver);
  const q = searchText(params.q);
  const page = pageNumber(params.page);
  const accounts = await loadAccountList(view, q, page);
  if (page && !accounts.list.length)
    redirect(listHref("/admin/accounts", { ver: view === "all" ? undefined : view, q }));
  return <AccountListView view={view} q={q} page={page} {...accounts} />;
}
