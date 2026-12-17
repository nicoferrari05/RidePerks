import { notFound } from "next/navigation";
import { mediaUrl, requireAdmin } from "@/lib/platform/data";
import AdminShell from "@/components/platform/AdminShell";
import { BusinessPageView } from "@/components/platform/admin/CatalogViews";
import { loadBusinessPage } from "@/lib/platform/admin-catalog";
import { uuidSchema } from "@/lib/platform/validation";

export const metadata = {
  title: "Comercio · RidePerks Admin",
  robots: { index: false, follow: false },
};

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ nuevo?: string; aviso?: string; restaurado?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const [data, query] = await Promise.all([loadBusinessPage(id), searchParams]);
  if (!data) notFound();
  const b = data.business;
  const media = {
    logo: b.logo_path ? { path: b.logo_path, url: mediaUrl(b.logo_path)! } : null,
    photos: (b.photo_paths || []).map((path) => ({ path, url: mediaUrl(path)! })),
  };
  return (
    <AdminShell>
      <BusinessPageView
        data={data}
        media={media}
        created={query.nuevo === "1"}
        notice={query.aviso || (query.restaurado ? "restaurado" : undefined)}
      />
    </AdminShell>
  );
}
