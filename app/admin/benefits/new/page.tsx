import { requireAdmin } from "@/lib/platform/data";
import AdminShell from "@/components/platform/AdminShell";
import { NewBenefitView } from "@/components/platform/admin/CatalogViews";
import { loadBenefitPage, loadBusinessOptions } from "@/lib/platform/admin-catalog";
import { uuidSchema } from "@/lib/platform/validation";

export const metadata = {
  title: "Nuevo beneficio · RidePerks Admin",
  robots: { index: false, follow: false },
};

// ?comercio=<id> comes from a business's page; ?desde=<id> copies a benefit.
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ comercio?: string; desde?: string }>;
}) {
  await requireAdmin();
  const query = await searchParams;
  const businesses = await loadBusinessOptions();
  const copy =
    query.desde && uuidSchema.safeParse(query.desde).success
      ? await loadBenefitPage(query.desde)
      : null;
  const from = copy?.benefit;
  const shopId = query.comercio || from?.business_id;
  const business = businesses.find((b) => b.id === shopId);
  return (
    <AdminShell>
      <NewBenefitView
        businesses={businesses}
        business={business}
        defaults={
          from
            ? {
                business_id: business ? from.business_id : undefined,
                title: from.title,
                discount_label: from.discount_label,
                description: from.description,
                terms: from.terms,
                category: from.category,
                savings_kind: from.savings_kind,
                savings_amount: from.savings_amount,
                regular_price: from.regular_price,
                special_price: from.special_price,
                savings_percent: from.savings_percent,
                savings_cap: from.savings_cap,
                monthly_limit: from.monthly_limit,
                valid_from: from.valid_from,
                valid_until: from.valid_until,
              }
            : business
              ? { business_id: business.id }
              : undefined
        }
      />
    </AdminShell>
  );
}
