import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/platform/data";
import { loadSupport, QUEUE_PAGE } from "@/lib/platform/admin-queue";
import { listHref, pageNumber, viewIn } from "@/lib/platform/admin-params";
import { SupportList } from "@/components/platform/admin/SupportList";
import { ListHead } from "@/components/platform/admin/ListHead";
import { Filters, Pager } from "@/components/platform/admin/Lists";
import { Empty } from "@/components/platform/ui";

export const metadata = {
  title: "Ayuda · RidePerks Admin",
  robots: { index: false, follow: false },
};

const VIEWS = ["open", "done"] as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; ver?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const view = viewIn(VIEWS, params.ver);
  const page = pageNumber(params.page);
  const { list, total } = await loadSupport(view === "open", page);
  const ver = view === "open" ? undefined : view;
  if (page && !list.length) redirect(listHref("/admin/support", { ver }));
  return (
    <section className="rp-stack tight">
      <ListHead title="Ayuda" />
      <Filters
        base="/admin/support"
        views={VIEWS}
        labels={{ open: "Abiertos", done: "Atendidos" }}
        counts={{ [view]: total }}
        current={view}
      />
      {list.length ? (
        <SupportList list={list} open={view === "open"} />
      ) : (
        <Empty title={view === "open" ? "Todo atendido" : "Nada por aquí todavía"}>
          {view === "open"
            ? "Los mensajes nuevos aparecerán aquí."
            : "Aquí quedan los mensajes que marcas como atendidos."}
        </Empty>
      )}
      <Pager base="/admin/support" view={ver} page={page} size={QUEUE_PAGE} total={total} />
    </section>
  );
}
