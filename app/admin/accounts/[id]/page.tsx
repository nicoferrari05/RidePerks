import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/platform/data";
import AdminShell from "@/components/platform/AdminShell";
import { AccountPageView } from "@/components/platform/admin/AccountViews";
import { loadAccountPage } from "@/lib/platform/admin-accounts";
import { uuidSchema } from "@/lib/platform/validation";

export const metadata = {
  title: "Cuenta · RidePerks Admin",
  robots: { index: false, follow: false },
};

// Read once per request; the access line compares end dates against it.
const readClock = () => Date.now();

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const data = await loadAccountPage(id);
  if (!data) notFound();
  return (
    <AdminShell>
      <AccountPageView data={data} now={readClock()} />
    </AdminShell>
  );
}
