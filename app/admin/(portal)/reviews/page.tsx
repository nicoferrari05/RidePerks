import { requireAdmin } from "@/lib/platform/data";
import { loadReviews } from "@/lib/platform/admin-queue";
import { adminIdentity } from "@/lib/platform/admin-identity";
import { ReviewList } from "@/components/platform/admin/ReviewList";
import { IdentityNotice } from "@/components/platform/admin/IdentityNotice";
import { ListHead } from "@/components/platform/admin/ListHead";
import { Empty } from "@/components/platform/ui";

export const metadata = {
  title: "Revisiones · RidePerks Admin",
  robots: { index: false, follow: false },
};

export default async function Page() {
  await requireAdmin();
  const [waiting, identity] = await Promise.all([loadReviews(), adminIdentity()]);
  const any = waiting.benefits.length + waiting.changes.length + waiting.requests.length > 0;
  return (
    <section className="rp-stack tight">
      <ListHead title="Revisiones" />
      {any ? (
        <>
          {!identity.linked && <IdentityNotice what="aprobar o devolver" />}
          <ReviewList {...waiting} />
        </>
      ) : (
        <Empty title="Todo revisado">
          Aquí llegan los beneficios y cambios que envían los comercios.
        </Empty>
      )}
    </section>
  );
}
