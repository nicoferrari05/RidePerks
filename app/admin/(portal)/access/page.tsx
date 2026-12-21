import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { requireAdmin } from "@/lib/platform/data";
import { adminIdentity } from "@/lib/platform/admin-identity";
import { searchText } from "@/lib/platform/admin-params";
import { loadAccess, searchDrivers } from "@/lib/platform/admin-access";
import { accessEventLabel } from "@/lib/platform/access-labels";
import { platforms, statuses } from "@/lib/platform/types";
import { uuidSchema } from "@/lib/platform/validation";
import { AccessForm, AccessSummary } from "@/components/platform/AccessForms";
import { Empty } from "@/components/platform/ui";
import { IdentityNotice } from "@/components/platform/admin/IdentityNotice";
import { BackLink, ListHead } from "@/components/platform/admin/ListHead";
import { SearchBox } from "@/components/platform/admin/Lists";

export const metadata = {
  title: "Membresías · RidePerks Admin",
  robots: { index: false, follow: false },
};

/** Without a driver: find one. */
async function Drivers({ q }: { q: string }) {
  const list = await searchDrivers(q);
  return (
    <section className="rp-stack tight">
      <ListHead title="Membresías" more />
      <SearchBox base="/admin/access" q={q} placeholder="Buscar conductor" />
      {list.length ? (
        <ul className="rp-admin-list">
          {list.map((p) => (
            <li key={p.id}>
              <Link href={"/admin/access?driver=" + p.id}>
                <span className="rp-admin-list-main">
                  <strong>{p.full_name || "Cuenta sin nombre"}</strong>
                  <span>
                    {[p.phone, p.platform && (platforms[p.platform] || p.platform)]
                      .filter(Boolean)
                      .join(" · ") || statuses[p.status]}
                  </span>
                </span>
                <ChevronRight className="rp-admin-chev" size={18} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="Sin resultados">Prueba con otro nombre o con el teléfono.</Empty>
      )}
    </section>
  );
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ driver?: string; q?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const id = uuidSchema.safeParse(params.driver);
  if (!id.success) return <Drivers q={searchText(params.q)} />;
  const [data, identity] = await Promise.all([loadAccess(id.data), adminIdentity()]);
  if (!data)
    return (
      <Empty title="No encontramos a este conductor" href="/admin/access" label="Buscar otro">
        Puede que su cuenta se haya eliminado.
      </Empty>
    );
  const { person, access, paidUntil, grants, events, now } = data;
  const lifetime = Boolean(access?.lifetime);
  return (
    <div className="rp-admin-page narrow">
      <BackLink href={"/admin/accounts/" + person.id} label="Su cuenta" />
      <header className="rp-admin-page-head">
        <div>
          <h1>{person.full_name || "Cuenta sin nombre"}</h1>
          <p className="rp-muted">Membresía y acceso</p>
        </div>
      </header>
      {!identity.linked && <IdentityNotice what="cambiar el acceso" />}
      <section className="rp-panel rp-stack">
        <AccessSummary
          status={access?.status}
          lifetime={lifetime}
          validUntil={access?.valid_until ?? null}
          paidUntil={paidUntil}
          grants={grants}
          now={now}
        />
        <AccessForm
          driverId={person.id}
          lifetime={lifetime}
          blocked={access?.status !== "enabled"}
        />
      </section>
      {events.length > 0 && (
        <section className="rp-stack tight">
          <h2>Últimos cambios</h2>
          <div className="rp-list">
            {events.map((e) => (
              <article className="rp-list-row" key={e.id}>
                <div>
                  <p>
                    <strong>{accessEventLabel(e.action, e.detail.kind)}</strong>
                    {" · "}
                    {e.detail.reason}
                  </p>
                  <p className="rp-muted">
                    {e.rp_profiles?.full_name || "Administrador"} ·{" "}
                    {new Date(e.created_at).toLocaleString("es-PA", {
                      timeZone: "America/Panama",
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
