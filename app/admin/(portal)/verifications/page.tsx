import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/platform/data";
import { loadVerifications, QUEUE_PAGE } from "@/lib/platform/admin-queue";
import { pageNumber } from "@/lib/platform/admin-params";
import { VerificationList } from "@/components/platform/admin/Verifications";
import { ListHead } from "@/components/platform/admin/ListHead";
import { Pager } from "@/components/platform/admin/Lists";
import { Empty } from "@/components/platform/ui";

export const metadata = {
  title: "Verificaciones · RidePerks Admin",
  robots: { index: false, follow: false },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireAdmin();
  const page = pageNumber((await searchParams).page);
  const { list, total } = await loadVerifications(page);
  // The last ones of a page were just answered.
  if (page && !list.length) redirect("/admin/verifications");
  return (
    <section className="rp-stack tight">
      <ListHead title="Verificaciones" />
      {list.length ? (
        <>
          <VerificationList list={list} />
          <Pager base="/admin/verifications" page={page} size={QUEUE_PAGE} total={total} />
          <details className="rp-admin-help">
            <summary>Cómo revisar una captura</summary>
            <ol className="rp-steps">
              <li>Debe ser el perfil de una app de conductores.</li>
              <li>El nombre y la plataforma deben coincidir con la cuenta.</li>
              <li>Apruébala o pide otra diciendo qué falta.</li>
            </ol>
          </details>
        </>
      ) : (
        <Empty title="Todo revisado">Las capturas nuevas aparecerán aquí.</Empty>
      )}
    </section>
  );
}
