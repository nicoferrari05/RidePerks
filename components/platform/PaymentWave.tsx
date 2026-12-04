"use client";
import type { ReactNode, RefObject } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import {
  DistortionWave,
  snapshot,
  type CaptureFunction,
} from "distortion-waves";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";

// Membresía → the moment Yappy confirms a payment: a wave in the brand blue
// leaves the pay button and carries the checkout panel into "Pago
// confirmado". The app does the same with Skia
// (mobile/src/components/platform/PayWave.tsx).
//
// distortion-waves (MIT, pinned) bends a picture of the two views with
// WebGL 2; without WebGL 2 it crossfades, and with reduced motion it skips
// the wave. It is a rare moment by design: only a payment seen going from
// pending to paid on this screen plays it, never a page load.

/** Brand value: a new brand book changes the wave's colour here. */
const WAVE_COLOR = "#0066CC";

/** The package's front leaps across a card this size in half a second
 * (its curve starts fast and is tuned for a whole screen): this one eases
 * in, so the wave is seen crossing for about a second, like the phone's.
 * The anticipation (0.5 s) plus `travel` stays inside the 3.6 s it plays. */
const WAVE_STYLE = {
  travel: 3,
  easeX1: 0.45,
  easeY1: 0,
  easeX2: 0.25,
  easeY2: 1,
};

const SIDES = ["top", "right", "bottom", "left"] as const;

/** "No border" for each side whose border is 0 wide but has a style. */
function noZeroBorders(el: Element) {
  const s = getComputedStyle(el);
  let out: Record<string, string> | undefined;
  for (const side of SIDES)
    if (
      s.getPropertyValue("border-" + side + "-style") !== "none" &&
      parseFloat(s.getPropertyValue("border-" + side + "-width")) === 0
    )
      (out ??= {})["border-" + side + "-style"] = "none";
  return out;
}

// The package pictures the views by copying only the styles that differ
// from a blank element's. Tailwind's preflight gives every element
// `border-style: solid` with a 0 width, so the copy keeps the style but not
// the width, and the picture draws a 3px ("medium") border in the text
// colour around everything. This is the package's own capture (the same
// overrides for the wave and its layer, from its source) plus "no border"
// wherever the width is 0.
const capture: CaptureFunction = async ({
  element,
  slot,
  width,
  height,
  scale,
  background,
  ignore,
}) => {
  const box = getComputedStyle(element);
  const left = parseFloat(box.borderLeftWidth) || 0;
  const top = parseFloat(box.borderTopWidth) || 0;
  const layer = element.querySelector(
    ':scope > [data-dw-layer="' + slot + '"]',
  );
  const wave: Record<string, string> = {
    "border-radius": "0",
    position: "absolute",
    left: -left + "px",
    top: -top + "px",
    right: "auto",
    bottom: "auto",
    margin: "0",
    transform: "none",
    translate: "none",
    rotate: "none",
    scale: "none",
    opacity: "1",
    visibility: "visible",
    width: element.offsetWidth + "px",
    height: element.offsetHeight + "px",
    "box-sizing": "border-box",
    "min-width": "0",
    "min-height": "0",
    "max-width": "none",
    "max-height": "none",
  };
  const shot = await snapshot(element, {
    width,
    height,
    scale,
    background,
    skip: ignore,
    force: (el) => {
      const own =
        el === element
          ? wave
          : el === layer
            ? { opacity: "1", visibility: "visible" }
            : undefined;
      const borders = noZeroBorders(el);
      return own || borders ? { ...borders, ...own } : undefined;
    },
  });
  return shot.canvas;
};

export type ConfirmedPayment = {
  orderId: string;
  amountCents: number;
  plan: "monthly" | "annual";
  validUntil: string | null;
};

export function PaymentWave({
  confirmed,
  source,
  onDone,
  children,
}: {
  /** Set when the payment is confirmed: the wave plays toward this. */
  confirmed: ConfirmedPayment | null;
  /** The element the wave leaves from (the pay button). */
  source: RefObject<HTMLElement | null>;
  onDone: () => void;
  /** The checkout panel the wave passes over. */
  children: ReactNode;
}) {
  return (
    <DistortionWave
      className="rp-pay-wave"
      revealed={Boolean(confirmed)}
      source={source}
      type="vertical"
      palette={WAVE_COLOR}
      waveStyle={WAVE_STYLE}
      capture={capture}
      revealedContent={
        confirmed ? (
          <PaymentConfirmed payment={confirmed} onDone={onDone} />
        ) : undefined
      }
    >
      {children}
    </DistortionWave>
  );
}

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
    <section className="rp-panel rp-pay-done" role="status">
      <span className="rp-pay-done-check" aria-hidden="true">
        <Check strokeWidth={2.5} />
      </span>
      <h2>Pago confirmado</h2>
      <p className="rp-muted">
        {until
          ? "Tu membresía está activa hasta el " + until + "."
          : "Tu membresía ya está activa."}
      </p>
      <p className="rp-pay-done-detail">
        ${(payment.amountCents / 100).toFixed(2)} ·{" "}
        {payment.plan === "annual" ? "Anual" : "Mensual"} · Ref.{" "}
        {payment.orderId}
      </p>
      <div className="rp-pay-done-actions">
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
