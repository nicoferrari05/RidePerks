import Link from "next/link";
import { requireAdmin } from "@/lib/platform/data";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import AdminShell from "@/components/platform/AdminShell";
import { Empty, Heading } from "@/components/platform/ui";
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
    <Link className="rp-text-link" href={"/admin/platform?tab=drivers&q=" + id}>
      {name || "Conductor"}
    </Link>
  );
  const quiet = !a.busy_days.length && !a.quick_hops.length && !a.shared_photos.length;
  return (
    <AdminShell>
      <Heading title="Alertas">
        Usos de los últimos 30 días que conviene revisar. Nada se bloquea solo:
        revisa el caso y, si hace falta, suspende la cuenta desde Conductores.
      </Heading>
      {quiet && (
        <Empty title="Todo en orden">
          <p>No hay usos fuera de lo normal en los últimos 30 días.</p>
        </Empty>
      )}
      {a.quick_hops.length > 0 && (
        <section className="rp-stack">
          <h2>Dos comercios en pocos minutos</h2>
          <p className="rp-muted">
            Usos en comercios distintos con menos de 10 minutos de diferencia.
            Puede ser una cuenta compartida.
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
        <section className="rp-stack">
          <h2>Muchos usos en un día</h2>
          <p className="rp-muted">Conductores con 5 usos o más el mismo día.</p>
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
        <section className="rp-stack">
          <h2>La misma imagen de verificación</h2>
          <p className="rp-muted">
            El mismo archivo enviado por conductores distintos. Solo detecta
            archivos idénticos, subidos desde diciembre de 2026.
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
    </AdminShell>
  );
}
