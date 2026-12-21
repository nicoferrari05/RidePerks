import Link from "next/link";
import { requireAdmin } from "@/lib/platform/data";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { ListHead } from "@/components/platform/admin/ListHead";
import { Empty } from "@/components/platform/ui";
import { dateLabel } from "@/lib/platform/types";
export const metadata = {
  title: "Alertas · RidePerks Admin",
  robots: { index: false, follow: false },
};

type Alerts = {
  busy_days: { driver_id: string; full_name: string; day: string; uses: number; businesses: number }[];
  quick_hops: {
    driver_id: string;
    full_name: string;
    at: string;
    from_business: string;
    to_business: string;
    minutes: number;
  }[];
  shared_photos: {
    hash: string;
    drivers: number;
    last_at: string;
    people: { id: string; name: string; status: string }[];
  }[];
};

const time = new Intl.DateTimeFormat("es-PA", {
  timeZone: "America/Panama",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const statusLabel: Record<string, string> = {
  pending: "pendiente",
  verified: "verificado",
  suspended: "suspendido",
  rejected: "rechazado",
};

// Usage worth a look (rp_admin_alerts): nothing is blocked automatically.
export default async function Page() {
  await requireAdmin();
  const { data, error } = await getSupabaseAdmin().rpc("rp_admin_alerts", { p_days: 30 });
  if (error) throw new Error("No pudimos cargar las alertas.");
  const a = data as Alerts;
  const driver = (id: string, name: string) => (
    <Link className="rp-text-link" href={"/admin/accounts/" + id}>
      {name || "Conductor"}
    </Link>
  );
  const quiet = !a.busy_days.length && !a.quick_hops.length && !a.shared_photos.length;
  return (
    <section className="rp-stack">
      <div className="rp-stack tight">
        <ListHead title="Alertas" more />
        {!quiet && (
          <p className="rp-muted">
            Últimos 30 días. Nada se bloquea solo: abre la cuenta y decide.
          </p>
        )}
      </div>
      {quiet && (
        <Empty title="Todo en orden">
          No hay usos fuera de lo normal en los últimos 30 días.
        </Empty>
      )}
      {a.quick_hops.length > 0 && (
        <section className="rp-stack tight">
          <h2>Dos comercios en pocos minutos</h2>
          <p className="rp-muted">
            Con menos de 10 minutos entre uno y otro. Puede ser una cuenta
            compartida.
          </p>
          <div className="rp-list">
            {a.quick_hops.map((h) => (
              <div className="rp-list-row" key={h.driver_id + h.at}>
                <div>
                  <h3>{driver(h.driver_id, h.full_name)}</h3>
                  <p>
                    {h.from_business} → {h.to_business} · {h.minutes}{" "}
                    {h.minutes === 1 ? "minuto" : "minutos"} · {time.format(new Date(h.at))}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      {a.busy_days.length > 0 && (
        <section className="rp-stack tight">
          <h2>Muchos usos en un día</h2>
          <p className="rp-muted">5 usos o más el mismo día.</p>
          <div className="rp-list">
            {a.busy_days.map((d) => (
              <div className="rp-list-row" key={d.driver_id + d.day}>
                <div>
                  <h3>{driver(d.driver_id, d.full_name)}</h3>
                  <p>
                    {d.uses} usos en {d.businesses}{" "}
                    {d.businesses === 1 ? "comercio" : "comercios"} ·{" "}
                    {dateLabel(d.day + "T12:00:00-05:00")}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      {a.shared_photos.length > 0 && (
        <section className="rp-stack tight">
          <h2>La misma imagen de verificación</h2>
          <p className="rp-muted">
            El mismo archivo enviado desde cuentas distintas.
          </p>
          <div className="rp-list">
            {a.shared_photos.map((s) => (
              <div className="rp-list-row" key={s.hash}>
                <div>
                  <h3>{s.drivers} conductores</h3>
                  <p>
                    {s.people.map((p, i) => (
                      <span key={p.id}>
                        {i > 0 && ", "}
                        {driver(p.id, p.name)} ({statusLabel[p.status] || p.status})
                      </span>
                    ))}
                  </p>
                  <p className="rp-muted">Último envío: {dateLabel(s.last_at)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </section>
  );
}
