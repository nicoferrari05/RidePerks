import { requireAdmin } from "@/lib/platform/data";
import AdminShell from "@/components/platform/AdminShell";
import { NewBusinessView } from "@/components/platform/admin/CatalogViews";

export const metadata = {
  title: "Nuevo comercio · RidePerks Admin",
  robots: { index: false, follow: false },
};

export default async function Page() {
  await requireAdmin();
  return (
    <AdminShell>
      <NewBusinessView />
    </AdminShell>
  );
}
