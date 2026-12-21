import { money } from "@/lib/platform/types";
import {
  EXPENSE_CATEGORIES,
  renewalOver,
  summarizeMonth,
  type BusinessStats as Stats,
  type Expense,
} from "@/lib/platform/business-stats";
import { AddExpense, DeleteExpense } from "./ExpenseForms";
import { MoreRows } from "./MoreRows";

const monthLong = new Intl.DateTimeFormat("es-PA", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const monthShort = new Intl.DateTimeFormat("es-PA", {
  month: "short",
  year: "2-digit",
  timeZone: "UTC",
});
const dayLabel = new Intl.DateTimeFormat("es-PA", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const asDate = (month: string) => new Date(month + "-15T12:00:00Z");
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const dollars = (cents: number) => money(cents / 100);
const pct = (value: number | null) => (value === null ? "—" : value + "%");

// The "Negocio" part of Métricas (issue #56): this month's result, CAC,
// renewal, sales and savings, six months side by side, and the expenses.
export default function BusinessStats({
  stats,
  expenses,
  today,
}: {
  stats: Stats;
  expenses: Expense[];
  today: string;
}) {
  const months = stats.months.map(summarizeMonth);
  const now = months[0];
  const raw = stats.months[0];
  const renewal = renewalOver(stats.months.slice(0, 3));
  const savers = Number(stats.savers) || 0;
  const savingsTotal = Number(stats.savings_total) || 0;
  const tiles: [string, string, string, boolean?][] = [
    [
      "Resultado del mes",
      dollars(now.resultCents),
      "Ingresos sin ITBMS menos gastos",
      now.resultCents < 0,
    ],
    [
      "Ingresos sin ITBMS",
      dollars(now.netRevenueCents),
      raw.payments +
        (Number(raw.payments) === 1 ? " pago · " : " pagos · ") +
        dollars(Number(raw.revenue_cents)) +
        " con ITBMS",
    ],
    [
      "Gastos del mes",
      dollars(now.expensesCents),
      dollars(Number(raw.marketing_cents)) + " en marketing",
    ],
    [
      "CAC",
      now.cacCents === null ? "—" : dollars(now.cacCents),
      now.newPaying
        ? now.newPaying +
          (now.newPaying === 1
            ? " conductor pagó por primera vez"
            : " conductores pagaron por primera vez")
        : "Nadie pagó por primera vez este mes",
    ],
    [
      "Renovación",
      pct(renewal.all),
      renewal.due
        ? "Mensual " +
          pct(renewal.monthly) +
          " · anual " +
          pct(renewal.annual) +
          " · últimos 3 meses"
        : "Todavía no ha vencido ninguna membresía",
    ],
    [
      "Ventas en comercios",
      money(now.sales),
      "Este mes, en " + now.salesUses + " de " + now.uses + " usos con monto",
    ],
    [
      "Ahorro total de conductores",
      money(savingsTotal),
      savers
        ? "Promedio " + money(savingsTotal / savers) + " por conductor"
        : "Todavía nadie ha ahorrado",
    ],
    [
      "Ventas totales en comercios",
      money(Number(stats.sales_total) || 0),
      stats.sales_uses_total + " de " + stats.uses_total + " usos con monto",
    ],
  ];
  return (
    <section className="rp-stack rp-business-stats" aria-labelledby="negocio">
      <div>
        <h2 id="negocio">Negocio</h2>
        <p className="rp-muted">
          {capital(monthLong.format(asDate(now.month)))}
        </p>
      </div>
      <dl className="rp-metrics rp-kpis">
        {tiles.map(([label, value, note, negative]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={negative ? "rp-negative" : undefined}>{value}</dd>
            <dd className="rp-muted">{note}</dd>
          </div>
        ))}
      </dl>

      <h3>Mes a mes</h3>
      <div className="rp-table-scroll" tabIndex={0} aria-label="Negocio mes a mes">
        <table className="rp-stats-table">
          <thead>
            <tr>
              <th scope="col">Mes</th>
              <th scope="col">Ingresos</th>
              <th scope="col">Gastos</th>
              <th scope="col">Resultado</th>
              <th scope="col">CAC</th>
              <th scope="col">Renovación</th>
              <th scope="col">Ventas</th>
              <th scope="col">Ahorro</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.month}>
                <th scope="row">{monthShort.format(asDate(m.month))}</th>
                <td>{dollars(m.netRevenueCents)}</td>
                <td>{dollars(m.expensesCents)}</td>
                <td className={m.resultCents < 0 ? "rp-negative" : undefined}>
                  {dollars(m.resultCents)}
                </td>
                <td>{m.cacCents === null ? "—" : dollars(m.cacCents)}</td>
                <td>{pct(m.renewal)}</td>
                <td>{money(m.sales)}</td>
                <td>{money(m.savings)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Gastos</h3>
      <AddExpense today={today} />
      {expenses.length ? (
        <MoreRows>
          {expenses.map((e) => (
            <div className="rp-list-row" key={e.id}>
              <div>
                <h3>{e.description}</h3>
                <p>
                  {EXPENSE_CATEGORIES[e.category]} ·{" "}
                  {dayLabel.format(new Date(e.spent_on + "T12:00:00Z"))}
                </p>
              </div>
              <div className="rp-expense-side">
                <span className="rp-count">{dollars(e.amount_cents)}</span>
                <DeleteExpense id={e.id} label={e.description} />
              </div>
            </div>
          ))}
        </MoreRows>
      ) : (
        <p className="rp-muted">
          Todavía no hay gastos. Regístralos para ver el resultado y el CAC.
        </p>
      )}

      <details className="rp-admin-help">
        <summary>Cómo se calcula</summary>
        <ul className="rp-steps">
          <li>
            Ingresos: lo cobrado con Yappy y lo acreditado a mano, sin ITBMS. La
            comisión de Yappy no se descuenta sola: regístrala como gasto.
          </li>
          <li>
            CAC: el gasto en marketing del mes entre quienes pagaron por primera
            vez ese mes.
          </li>
          <li>
            Renovación: de las membresías que vencieron hace más de 7 días,
            cuántas se pagaron otra vez a tiempo. No cuenta el acceso de por
            vida.
          </li>
          <li>
            Ventas: el monto que el comercio anota al aplicar el beneficio, que
            es opcional. No cuentan los comercios de prueba.
          </li>
        </ul>
      </details>
    </section>
  );
}
