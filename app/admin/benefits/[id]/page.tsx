import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/platform/data";
import AdminShell from "@/components/platform/AdminShell";
import { BenefitPageView } from "@/components/platform/admin/CatalogViews";
import { loadBenefitPage, loadBusinessOptions } from "@/lib/platform/admin-catalog";
import { uuidSchema } from "@/lib/platform/validation";

export const metadata = {
  title: "Beneficio · RidePerks Admin",
  robots: { index: false, follow: false },
};

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ restaurado?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const [data, businesses, query] = await Promise.all([
    loadBenefitPage(id),
    loadBusinessOptions(),
    searchParams,
  ]);
  if (!data) notFound();
  return (
    <AdminShell>
      <BenefitPageView
        benefit={data.benefit}
        business={data.business}
        businesses={businesses}
        uses={data.uses}
        lastUse={data.lastUse}
        restored={query.restaurado === "1"}
      />
    </AdminShell>
  );
}
