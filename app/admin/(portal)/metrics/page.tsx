import Link from "next/link";
import { requireAdmin } from "@/lib/platform/data";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import BarChart, { type Bar } from "@/components/platform/BarChart";
import LiveUses from "@/components/platform/admin/LiveUses";
import BusinessStats from "@/components/platform/admin/BusinessStats";
import {
  panamaToday,
  type BusinessStats as Stats,
  type Expense,
} from "@/lib/platform/business-stats";
import { MoreRows } from "@/components/platform/admin/MoreRows";
import { ListHead } from "@/components/platform/admin/ListHead";
import { loadPending } from "@/lib/platform/admin-pending";
import { dateLabel, money } from "@/lib/platform/types";
export const metadata = {
  title: "Métricas · RidePerks Admin",
  robots: { index: false, follow: false },
};
type Metrics = {
  drivers: number;
  verified: number;
  with_access: number;
  businesses: number;
  benefits: number;
  revenue_month: number;
  revenue_prev: number;
  uses_month: number;
  uses_prev: number;
  savings_month: number;
  signups_month: number;
  rating_avg: number | null;
  ratings: number;
  not_applied: number;
  signups_daily: { day: string; value: number }[];
  uses_daily: { day: string; value: number }[];
};
const short = new Intl.DateTimeFormat("es-PA", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
function bars(rows: { day: string; value: number }[]): Bar[] {
  return rows.map((r) => ({
    label: short.format(new Date(r.day + "T00:00:00Z")),
    value: Number(r.value) || 0,
  }));
}
function change(now: number, before: number) {
  if (!before) return null;
  const pct = Math.round(((now - before) / before) * 100);
  return (pct > 0 ? "+" : "") + pct + "% vs. mes pasado";
}
// One screen with how RidePerks is doing, from rp_admin_metrics, plus the
// business stats and expenses (rp_admin_business_stats, rp_expenses).
export default async function Page() {
  await requireAdmin();
  const db = getSupabaseAdmin();
  const [result, reports, business, expenses, pending] = await Promise.all([
    db.rpc("rp_admin_metrics"),
    db
      .from("rp_redemption_feedback")
      .select(
        "redemption_id,rating,applied,comment,created_at,rp_businesses(name)",
      )
      .or("applied.eq.false,rating.lte.2")
      .order("created_at", { ascending: false })
      .limit(20),
    db.rpc("rp_admin_business_stats", { p_months: 6 }),
    db
      .from("rp_expenses")
      .select("id,spent_on,amount_cents,category,description")
      .order("spent_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(50),
    loadPending(),
  ]);
  if (result.error) throw new Error("No pudimos calcular las métricas.");
  const today = panamaToday();
  const m = result.data as Metrics;
  const tiles: [string, string, string | null][] = [
    [
      "Ingresos del mes",
      money(m.revenue_month / 100),
      change(m.revenue_month, m.revenue_prev),
    ],
    ["Usos del mes", String(m.uses_month), change(m.uses_month, m.uses_prev)],
    ["Ahorro de conductores", money(Number(m.savings_month)), "Este mes"],
    [
      "Conductores con acceso",
      String(m.with_access),
      m.verified + " verificados de " + m.drivers,
    ],
    ["Registros del mes", String(m.signups_month), null],
    [
      "Comercios activos",
      String(m.businesses),
      m.benefits + " beneficios publicados",
    ],
  ];
  const todo: [string, number, string][] = [
    ["Verificaciones", pending.verifications, "/admin/verifications"],
    ["Revisiones", pending.reviews, "/admin/reviews"],
    ["Mensajes de ayuda", pending.support, "/admin/support"],
  ];
  return (
    <>
      <ListHead title="Métricas" more />
      <section className="rp-stack rp-admin-metrics">
      <dl className="rp-metrics rp-kpis six">
        {tiles.map(([label, value, note]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
            {note && <dd className="rp-muted">{note}</dd>}
          </div>
        ))}
      </dl>
      <LiveUses />
      <section className="rp-menu phone-only" aria-label="Por atender">
        {todo.map(([label, count, href]) => (
          <Link key={label} href={href}>
            <span>{label}</span>
            <span className={"rp-menu-value" + (count ? " rp-count" : "")}>
              {count}
            </span>
          </Link>
        ))}
      </section>
      {business.error || expenses.error ? (
        <p className="rp-error" role="alert">
          No pudimos calcular las cifras de negocio. Intenta nuevamente en un
          momento.
        </p>
      ) : (
        <BusinessStats
          stats={business.data as Stats}
          expenses={expenses.data as Expense[]}
          today={today}
        />
      )}
      <div className="rp-chart-grid">
        <BarChart
          title="Conductores nuevos por día"
          unit="registros"
          bars={bars(m.signups_daily)}
        />
        <BarChart title="Usos por día" unit="usos" bars={bars(m.uses_daily)} />
      </div>
      <section className="rp-stack tight">
        <h2>Opiniones de conductores</h2>
        <p className="rp-muted">
          {m.ratings
            ? "Promedio " +
              Number(m.rating_avg).toFixed(1) +
              " ★ en " +
              m.ratings +
              " opiniones en 90 días. En " +
              m.not_applied +
              " no se aplicó el beneficio."
            : "Todavía no hay opiniones en los últimos 90 días."}
        </p>
        {reports.data && reports.data.length > 0 && (
          <MoreRows>
            {reports.data.map((r) => (
              <div className="rp-list-row" key={r.redemption_id}>
                <div>
                  <h3>
                    {(r.rp_businesses as unknown as { name: string } | null)
                      ?.name || "Comercio"}{" "}
                    · {r.rating} ★
                  </h3>
                  <p>
                    {r.applied ? "Sí se aplicó" : "No se aplicó"} ·{" "}
                    {dateLabel(r.created_at)}
                  </p>
                  {r.comment && <p>{r.comment}</p>}
                </div>
                {!r.applied && (
                  <span className="rp-badge pending">Revisar</span>
                )}
              </div>
            ))}
          </MoreRows>
        )}
      </section>
      </section>
    </>
  );
}
