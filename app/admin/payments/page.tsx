import { requireAdmin } from "@/lib/platform/data";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { Heading, Empty } from "@/components/platform/ui";
import AdminShell from "@/components/platform/AdminShell";
import { money, dateLabel } from "@/lib/platform/types";
import { CreditPayment } from "@/components/platform/AccessForms";
import { Download } from "lucide-react";

// "2026-11" for the Panama month of a date, and the last three of them.
const panamaMonthOf = (d: Date) => new Date(d.getTime() - 5 * 3600000).toISOString().slice(0, 7);
function lastMonths(now = new Date()) {
  const [y, m] = panamaMonthOf(now).split("-").map(Number);
  return [0, 1, 2].map((back) => {
    const d = new Date(Date.UTC(y, m - 1 - back, 1));
    return d.toISOString().slice(0, 7);
  });
}
const monthName = (month: string) =>
  new Intl.DateTimeFormat("es-PA", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(month + "-15T12:00:00Z"),
  );
export const metadata = {
  title: "Pagos de membresías · RidePerks",
  robots: { index: false, follow: false },
};
export default async function Page() {
  await requireAdmin();
  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from("rp_payment_orders")
    .select(
      "id,status,amount_cents,plan,created_at,paid_at,period_end,rp_profiles(full_name)",
    )
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error("No pudimos cargar los pagos.");
  const months = lastMonths();
  const paid = await db
    .from("rp_payment_orders")
    .select("paid_at,amount_cents")
    .eq("status", "paid")
    .gte("paid_at", new Date(months[2] + "-01T00:00:00-05:00").toISOString())
    .limit(10000);
  if (paid.error) throw new Error("No pudimos cargar los pagos.");
  const totals = Object.fromEntries(months.map((m) => [m, { count: 0, cents: 0 }]));
  for (const o of paid.data) {
    const t = totals[panamaMonthOf(new Date(o.paid_at))];
    if (t) {
      t.count++;
      t.cents += o.amount_cents;
    }
  }
  const labels: Record<string, string> = {
    pending: "Pendiente",
    paid: "Pagado",
    rejected: "Rechazado",
    cancelled: "Cancelado",
    expired: "Vencido",
  };
  return (
    <AdminShell>
      <Heading title="Pagos">
        Últimas 100 órdenes. Solo una confirmación válida de Yappy activa la
        membresía.
      </Heading>
      {/* The last three months as cards (December 9, 2026): what came in,
          big, and the CSV for the DGI invoices right under it. */}
      <section className="rp-stack" aria-labelledby="billing-title">
        <div className="rp-admin-section-head">
          <h2 id="billing-title">Resumen para facturar</h2>
        </div>
        <div className="rp-admin-cards">
          {months.map((m, i) => (
            <article key={m} className="rp-admin-card rp-admin-stat" data-current={i === 0 ? "" : undefined}>
              <p className="rp-admin-stat-label">
                {monthName(m)}
                {i === 0 ? " · en curso" : ""}
              </p>
              <strong>{money(totals[m].cents / 100)}</strong>
              <p className="rp-muted">
                {totals[m].count} {totals[m].count === 1 ? "pago" : "pagos"}
              </p>
              <div className="rp-admin-card-actions row">
                <a className="rp-text-link" href={"/admin/payments/export?month=" + m} download>
                  <Download size={16} aria-hidden="true" /> Descargar CSV
                </a>
              </div>
            </article>
          ))}
        </div>
        <p className="rp-muted">
          CSV para Excel con fecha, nombre, correo, concepto y monto de cada
          pago, para emitir las facturas en el sistema de la DGI.
        </p>
      </section>
      <div className="rp-admin-section-head">
        <h2>
          Órdenes<span className="rp-muted"> · {data.length}</span>
        </h2>
      </div>
      {data.length ? (
        <div className="rp-admin-cards">
          {data.map((o) => (
            <article className="rp-admin-card" key={o.id}>
              <div className="rp-admin-card-head">
                <div>
                  <h3>
                    {(o.rp_profiles as unknown as { full_name: string })
                      ?.full_name || "Conductor"}
                  </h3>
                  <p>
                    {o.plan === "annual" ? "Plan anual" : "Plan mensual"} ·{" "}
                    {dateLabel(o.created_at)}
                  </p>
                </div>
                <span
                  className={
                    "rp-badge " +
                    (o.status === "paid"
                      ? "good"
                      : o.status === "pending"
                        ? "pending"
                        : "")
                  }
                >
                  {labels[o.status]}
                </span>
              </div>
              <p className="rp-admin-amount">{money(o.amount_cents / 100)}</p>
              <dl className="rp-admin-meta">
                <div>
                  <dt>Ref.</dt>
                  <dd className="rp-admin-id">{o.id}</dd>
                </div>
                {o.period_end && (
                  <div>
                    <dt>Vigencia</dt>
                    <dd>hasta {dateLabel(o.period_end)}</dd>
                  </div>
                )}
              </dl>
              {o.status !== "paid" && (
                <div className="rp-admin-card-actions">
                  <CreditPayment order={o.id} />
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <Empty title="Todavía no hay órdenes">
          <p>Los pagos de membresía con Yappy aparecerán aquí.</p>
        </Empty>
      )}
      <p className="rp-muted">
        Para investigar un cobro, compara la referencia con Yappy Comercial.
        Este panel no ejecuta devoluciones. Las órdenes pendientes pasan a
        «Vencido» después de 24 horas; si Yappy confirma un pago que no llegó,
        acredítalo manualmente con su motivo.
      </p>
    </AdminShell>
  );
}
