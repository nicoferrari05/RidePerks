import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";

// Membresía → what replaces the checkout once Yappy confirms a payment this
// screen saw go from pending to paid. It settles in plainly (rp-done-in);
// the wave is kept for rewards (Wave.tsx).

export type ConfirmedPayment = {
  orderId: string;
  amountCents: number;
  plan: "monthly" | "annual";
  validUntil: string | null;
};

export function PaymentConfirmed({
  payment,
  onDone,
}: {
  payment: ConfirmedPayment;
  onDone: () => void;
}) {
  const until = payment.validUntil
    ? new Date(payment.validUntil).toLocaleDateString("es-PA", {
        timeZone: "America/Panama",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;
  return (
    <section className="rp-panel rp-done rp-done-in" role="status">
      <span className="rp-done-check" aria-hidden="true">
        <Check strokeWidth={2.5} />
      </span>
      <h2>Pago confirmado</h2>
      <p className="rp-muted">
        {until
          ? "Tu membresía está activa hasta el " + until + "."
          : "Tu membresía ya está activa."}
      </p>
      <p className="rp-done-detail">
        ${(payment.amountCents / 100).toFixed(2)} ·{" "}
        {payment.plan === "annual" ? "Anual" : "Mensual"} · Ref.{" "}
        {payment.orderId}
      </p>
      <div className="rp-done-actions">
        <Link
          className={buttonVariants({ variant: "secondary", size: "lg" })}
          href={"/driver/membership/receipt/" + payment.orderId}
        >
          Ver recibo
        </Link>
        <Button size="lg" onClick={onDone}>
          Listo
        </Button>
      </div>
    </section>
  );
}
