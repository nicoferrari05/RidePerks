"use client";
import { createElement, useEffect, useRef, useState } from "react";
import Script from "next/script";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  PaymentConfirmed,
  type ConfirmedPayment,
} from "@/components/platform/PaymentConfirmed";
type ButtonElement = HTMLElement & {
  eventPayment: (data: {
    transactionId: string;
    token: string;
    documentName: string;
  }) => void;
  isButtonLoading: boolean;
};
type Order = {
  id: string;
  status: string;
  created_at: string;
  amount_cents: number;
  plan?: "monthly" | "annual";
};
const PLAN_OPTIONS = {
  monthly: {
    label: "Mensual",
    price: "$15.00",
    note: "al mes",
    consent:
      "Acepto pagar $15.00 por un mes de membresía. La renovación es manual y no hay cargos automáticos.",
  },
  annual: {
    label: "Anual",
    price: "$150.00",
    note: "un solo pago · ahorras 17%",
    consent:
      "Acepto pagar $150.00 en un solo pago por 12 meses de membresía. No hay cargos automáticos ni renovación automática.",
  },
} as const;
type PlanId = keyof typeof PLAN_OPTIONS;
/** Why a payment that was waiting for Yappy didn't go through (same words
 * as the app's Membresía). */
const NOT_PAID: Record<string, string> = {
  rejected: "Yappy rechazó el pago. Revisa tu saldo o tu límite e intenta de nuevo.",
  cancelled: "El pago se canceló en Yappy. Puedes intentarlo de nuevo.",
  expired: "La solicitud venció sin confirmarse. Puedes enviarla de nuevo.",
};
type Summary = {
  validUntil: string | null;
  orders: Order[];
  access?: { status: string; lifetime: boolean };
};
export default function YappyCheckout({
  phone: initialPhone,
  scriptUrl,
  initialPlan = "monthly",
  initialAccess,
}: {
  phone: string;
  scriptUrl: string;
  initialPlan?: PlanId;
  /** What the page already knew about the membership: without it the checkout
   * showed for a moment to people who have nothing to pay. */
  initialAccess: { validUntil: string | null; status: string; lifetime: boolean; readAt: number };
}) {
  const [phone, setPhone] = useState(
    initialPhone.replace(/^\+?507/, "").replace(/\D/g, ""),
  );
  const [plan, setPlan] = useState<PlanId>(initialPlan);
  const [consent, setConsent] = useState(false),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false),
    [summary, setSummary] = useState<Summary>({
      validUntil: initialAccess.validUntil,
      orders: [],
      access: { status: initialAccess.status, lifetime: initialAccess.lifetime },
    });
  const [pending, setPending] = useState(false);
  const [buttonVersion, setButtonVersion] = useState(0);
  // Set when this screen saw the payment go from pending to paid: the
  // checkout gives way to "Pago confirmado" (PaymentConfirmed).
  const [confirmed, setConfirmed] = useState<ConfirmedPayment | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef({ phone, consent, pending, plan });
  useEffect(() => {
    latest.current = { phone, consent, pending, plan };
  }, [phone, consent, pending, plan]);
  const [observedAt, setObservedAt] = useState(initialAccess.readAt);
  useEffect(() => {
    let cancelled = false;
    async function refresh() {
      try {
        const r = await fetch("/api/payments/yappy", { cache: "no-store" });
        if (r.ok && !cancelled) {
          const data = await r.json();
          setSummary(data);
          setObservedAt(Date.now());
          const top: Order | undefined = data.orders?.[0];
          if (top?.status === "paid") setMessage("");
          // It was waiting for Yappy and ended without being paid.
          else if (latest.current.pending && top && top.status !== "pending")
            setMessage(NOT_PAID[top.status] ?? NOT_PAID.expired);
          if (latest.current.pending && top?.status === "paid")
            setConfirmed({
              orderId: top.id,
              amountCents: top.amount_cents,
              plan: top.plan === "annual" ? "annual" : "monthly",
              validUntil: data.validUntil ?? null,
            });
          setPending(
            data.orders?.[0]?.status === "pending" &&
              Date.now() - new Date(data.orders[0].created_at).getTime() <
                600000,
          );
        }
      } catch {
        /* Keep the last known state; a network error never confirms payment. */
      }
    }
    void refresh();
    const timer = setInterval(() => void refresh(), pending ? 4000 : 30000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [pending]);
  const blocked = Boolean(
    summary.access && summary.access.status !== "enabled",
  );
  const lifetime = Boolean(summary.access?.lifetime);
  const active =
    !blocked &&
    summary.validUntil &&
    new Date(summary.validUntil).getTime() > observedAt;
  const renew =
    !blocked &&
    !lifetime &&
    (!active ||
      new Date(summary.validUntil!).getTime() < observedAt + 7 * 86400000);
  // Yappy's button is on screen: it's a new element each time it comes back.
  const buttonShown = renew && !confirmed;
  useEffect(() => {
    if (!ready || !buttonShown) return;
    const button = host.current?.querySelector(
      "btn-yappy",
    ) as ButtonElement | null;
    if (!button) return;
    let inFlight = false;
    const captureClick = (event: Event) => {
      if (inFlight || latest.current.pending) return;
      const invalid = !latest.current.consent
        ? "Acepta el precio y las condiciones antes de continuar."
        : !/^6\d{7}$/.test(latest.current.phone)
          ? "Escribe tu número de Yappy de 8 dígitos."
          : "";
      if (invalid) {
        event.preventDefault();
        event.stopImmediatePropagation();
        setMessage(invalid);
      }
    };
    const click = async () => {
      if (inFlight) return;
      if (latest.current.pending) {
        setMessage(
          "Ya tienes un pago pendiente. Espera la confirmación de Yappy.",
        );
        return;
      }
      if (!latest.current.consent) {
        setMessage("Acepta el precio y las condiciones antes de continuar.");
        return;
      }
      if (!/^6\d{7}$/.test(latest.current.phone)) {
        setMessage("Escribe tu número de Yappy de 8 dígitos.");
        return;
      }
      inFlight = true;
      setBusy(true);
      setMessage("");
      button.isButtonLoading = true;
      try {
        const r = await fetch("/api/payments/yappy", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: latest.current.phone,
            accepted: latest.current.consent,
            plan: latest.current.plan,
          }),
        });
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "No pudimos iniciar el pago.");
        setPending(true);
        button.eventPayment({
          transactionId: data.transactionId,
          token: data.token,
          documentName: data.documentName,
        });
      } catch (e) {
        setMessage(
          e instanceof Error ? e.message : "No pudimos conectar con Yappy.",
        );
        setButtonVersion((v) => v + 1);
      } finally {
        inFlight = false;
        setBusy(false);
        button.isButtonLoading = false;
      }
    };
    const success = () => {
      setPending(true);
      setMessage(
        "Recibimos tu solicitud. Esperamos la confirmación de Yappy; tu membresía se actualizará aquí.",
      );
    };
    const error = () => {
      setMessage(
        "El proceso de Yappy se interrumpió. Revisa el estado del pago antes de intentarlo nuevamente.",
      );
    };
    button.addEventListener("click", captureClick, true);
    button.addEventListener("eventClick", click);
    button.addEventListener("eventSuccess", success);
    button.addEventListener("eventError", error);
    return () => {
      button.removeEventListener("click", captureClick, true);
      button.removeEventListener("eventClick", click);
      button.removeEventListener("eventSuccess", success);
      button.removeEventListener("eventError", error);
    };
  }, [ready, buttonShown, buttonVersion]);
  const labels: Record<string, string> = {
    pending: "Pendiente de confirmación",
    paid: "Pagado",
    rejected: "Rechazado",
    cancelled: "Cancelado",
    expired: "Vencido",
  };
  return (
    <div className="rp-stack">
      <Script
        src={scriptUrl}
        type="module"
        onReady={() =>
          void customElements
            .whenDefined("btn-yappy")
            .then(() => setReady(true))
        }
        onError={() =>
          setMessage(
            "No pudimos cargar Yappy. Recarga la página para intentar nuevamente.",
          )
        }
      />
      {blocked && (
        <p className="rp-error" role="status">
          Tu acceso está suspendido o cancelado. Contacta a RidePerks desde
          Ayuda.
        </p>
      )}
      {lifetime && !blocked && (
        <p className="rp-success" role="status">
          Tienes acceso permanente. No necesitas pagar.
        </p>
      )}
      {active && !lifetime && !confirmed && (
        <p className="rp-success" role="status">
          Membresía activa hasta el{" "}
          {new Date(summary.validUntil!).toLocaleDateString("es-PA", {
            timeZone: "America/Panama",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
          .
        </p>
      )}
      {confirmed ? (
        <PaymentConfirmed
          payment={confirmed}
          onDone={() => setConfirmed(null)}
        />
      ) : (
        renew && (
          <section className="rp-panel rp-stack">
            <h2>{summary.validUntil ? "Renueva tu membresía" : "Activa tu membresía"}</h2>
            <div
              className="rp-plan-picker"
              role="radiogroup"
              aria-label="Plan de membresía"
            >
              {(Object.keys(PLAN_OPTIONS) as PlanId[]).map((id) => (
                <label
                  key={id}
                  className="rp-plan-option"
                  data-selected={plan === id ? "" : undefined}
                >
                  <input
                    type="radio"
                    name="plan"
                    value={id}
                    checked={plan === id}
                    onChange={() => {
                      setPlan(id);
                      setConsent(false);
                    }}
                    disabled={busy || pending}
                  />
                  <span className="rp-plan-name">{PLAN_OPTIONS[id].label}</span>
                  <strong className="rp-plan-price">
                    {PLAN_OPTIONS[id].price}
                  </strong>
                  <span className="rp-plan-note">{PLAN_OPTIONS[id].note}</span>
                </label>
              ))}
            </div>
            <div className="rp-field">
              <label htmlFor="yappy-phone">Tu número de Yappy</label>
              <input
                id="yappy-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={8}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                placeholder="60000000"
                disabled={busy || pending}
              />
            </div>
            <label className="rp-check">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                disabled={busy || pending}
              />
              <span>{PLAN_OPTIONS[plan].consent}</span>
            </label>
            {pending && (
              <>
                <p role="status">Esperando que confirmes el pago en Yappy.</p>
                {/* A wrong number or an ignored request left the payment
                    waiting with no way out (December 2026). */}
                <Button
                  type="button"
                  variant="ghost"
                  onClick={async () => {
                    if (
                      !confirm(
                        "¿Cancelar este pago? Si ya lo confirmaste en Yappy, se aplica igual.",
                      )
                    )
                      return;
                    const r = await fetch("/api/payments/yappy", {
                      method: "DELETE",
                    }).catch(() => null);
                    if (r?.ok) {
                      setMessage("");
                      setPending(false);
                    } else setMessage("No pudimos cancelar el pago.");
                  }}
                >
                  Cancelar este pago
                </Button>
              </>
            )}
            {/* Yappy's own dialog/backdrop render at z-index 5/10 inside its
              shadow root. Our fixed sidebar and bottom nav sit at z-index
              30, so without a stacking context of our own above that, they
              paint over Yappy's full-screen overlay instead of sitting
              behind it — this is what elevates it above them. */}
            <div ref={host} className="rp-yappy-host">
              {createElement("btn-yappy", {
                key: buttonVersion,
                theme: "orange",
              })}
            </div>
            {!ready && !pending && <p className="rp-muted">Cargando Yappy…</p>}
          </section>
        )
      )}
      {message && (
        <p className="rp-muted" role="status">
          {message}
        </p>
      )}
      {!!summary.orders.length && (
        <section>
          <h2 className="mb-4">Tus pagos</h2>
          <div className="rp-list">
            {summary.orders.map((o) => (
              <div className="rp-list-row" key={o.id}>
                <div>
                  <strong>
                    ${(o.amount_cents / 100).toFixed(2)} ·{" "}
                    {o.plan === "annual" ? "Anual · " : ""}
                    {labels[o.status] || o.status}
                  </strong>
                  <p className="rp-muted">
                    {new Date(o.created_at).toLocaleDateString("es-PA")} · Ref.{" "}
                    {o.id}
                  </p>
                </div>
                {o.status === "paid" && (
                  <Link
                    className="rp-text-link"
                    href={"/driver/membership/receipt/" + o.id}
                  >
                    Recibo
                  </Link>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
