import Link from "next/link";
import { redirect } from "next/navigation";
import { Download } from "lucide-react";
import { requireAdmin } from "@/lib/platform/data";
import {
  loadBilling,
  loadOrders,
  ORDERS_PAGE,
  PAYMENT_VIEWS,
  type Order,
  type PaymentView,
} from "@/lib/platform/admin-payments";
import { listHref, pageNumber, searchText, viewIn } from "@/lib/platform/admin-params";
import { creditPayment } from "@/lib/platform/access-actions";
import { removeOrder } from "@/lib/platform/admin-cleanup-actions";
import { money, dateLabel } from "@/lib/platform/types";
import { Empty } from "@/components/platform/ui";
import { ListHead } from "@/components/platform/admin/ListHead";
import { Filters, Pager, SearchBox } from "@/components/platform/admin/Lists";
import { ConfirmButton, NoteButton } from "@/components/platform/admin/Dialogs";

export const metadata = {
  title: "Pagos · RidePerks Admin",
  robots: { index: false, follow: false },
};

const VIEW_LABELS: Record<PaymentView, string> = {
  all: "Todos",
  paid: "Pagados",
  pending: "Pendientes",
  other: "Sin pagar",
};
const STATUS: Record<string, { label: string; tone: string }> = {
  paid: { label: "Pagado", tone: "good" },
  pending: { label: "Pendiente", tone: "pending" },
  rejected: { label: "Rechazado", tone: "" },
  cancelled: { label: "Cancelado", tone: "" },
  expired: { label: "Vencido", tone: "" },
};
const monthName = (month: string) => {
  const text = new Intl.DateTimeFormat("es-PA", { month: "long", timeZone: "UTC" }).format(
    new Date(month + "-15T12:00:00Z"),
  );
  return text.charAt(0).toUpperCase() + text.slice(1);
};

function OrderRow({ o }: { o: Order }) {
  const status = STATUS[o.status] || { label: o.status, tone: "" };
  return (
    <li className="rp-admin-order">
      <div className="rp-admin-list-main">
        <strong>
          <Link href={"/admin/accounts/" + o.driver_id}>{o.name}</Link>
        </strong>
        <span>
          {o.plan === "annual" ? "Anual" : "Mensual"} · {dateLabel(o.paid_at || o.created_at)}
          {o.period_end ? " · hasta el " + dateLabel(o.period_end) : ""}
        </span>
      </div>
      <div className="rp-admin-list-side">
        <strong className="rp-admin-list-amount">{money(o.amount_cents / 100)}</strong>
        <span className={"rp-badge " + status.tone}>{status.label}</span>
      </div>
      <span className="rp-admin-id">{o.id}</span>
      {o.status !== "paid" && (
        <div className="rp-admin-answers">
          <NoteButton
            action={creditPayment}
            fields={{ order: o.id }}
            label="Acreditar"
            title={"Acreditar el pago de " + o.name}
            text="Solo si Yappy confirma que cobró. Activa la membresía y queda en el historial."
            name="reason"
            field="Motivo"
            confirm="Acreditar"
          />
          {o.removable && (
            <ConfirmButton
              action={removeOrder}
              fields={{ id: o.id }}
              label="Eliminar"
              title="¿Eliminar esta orden?"
              text={
                "Nunca se pagó: " +
                o.name +
                ", " +
                money(o.amount_cents / 100) +
                ". No cambia su cuenta ni tus ingresos."
              }
            />
          )}
        </div>
      )}
    </li>
  );
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ ver?: string; q?: string; page?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const view = viewIn(PAYMENT_VIEWS, params.ver);
  const q = searchText(params.q);
  const page = pageNumber(params.page);
  const ver = view === "all" ? undefined : view;
  const [{ list, total }, months] = await Promise.all([loadOrders(view, q, page), loadBilling()]);
  if (page && !list.length) redirect(listHref("/admin/payments", { ver, q }));
  return (
    <section className="rp-stack tight">
      <ListHead title="Pagos" />
      {/* What came in each month, and its file for the DGI invoices. */}
      <ul className="rp-admin-months">
        {months.map((m, i) => (
          <li key={m.month} data-current={i === 0 ? "" : undefined}>
            <span>{monthName(m.month)}</span>
            <strong>{money(m.cents / 100)}</strong>
            <span>
              {m.count} {m.count === 1 ? "pago" : "pagos"}
            </span>
            <a href={"/admin/payments/export?month=" + m.month} download>
              <Download size={16} aria-hidden="true" />
              CSV
              <span className="sr-only"> de {monthName(m.month)} para facturar</span>
            </a>
          </li>
        ))}
      </ul>
      <div className="rp-admin-toolbar">
        <SearchBox
          base="/admin/payments"
          view={ver}
          q={q}
          placeholder="Buscar por nombre o referencia"
        />
        <Filters
          base="/admin/payments"
          views={PAYMENT_VIEWS}
          labels={VIEW_LABELS}
          current={view}
          q={q}
        />
      </div>
      {list.length ? (
        <ul className="rp-admin-list">
          {list.map((o) => (
            <OrderRow key={o.id} o={o} />
          ))}
        </ul>
      ) : (
        <Empty title={q ? "Sin resultados" : "No hay pagos aquí"}>
          {q
            ? "Prueba con otro nombre o con la referencia completa."
            : "Los pagos con Yappy aparecerán aquí."}
        </Empty>
      )}
      <Pager
        base="/admin/payments"
        view={ver}
        q={q}
        page={page}
        size={ORDERS_PAGE}
        total={total}
      />
      <details className="rp-admin-help">
        <summary>Cómo funcionan los pagos</summary>
        <ul className="rp-steps">
          <li>Solo la confirmación de Yappy activa una membresía.</li>
          <li>Una orden pendiente vence a las 24 horas.</li>
          <li>
            Si Yappy cobró y aquí no aparece, compara la referencia con Yappy
            Comercial y acredítala.
          </li>
          <li>Las devoluciones se hacen en Yappy Comercial.</li>
        </ul>
      </details>
    </section>
  );
}
