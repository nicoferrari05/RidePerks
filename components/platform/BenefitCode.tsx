"use client";
import { useEffect, useState } from "react";
import QRCode from "react-qr-code";
import Link from "next/link";
import { CheckCircle2, QrCode, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
type Use = {
  id: string;
  savings_amount: number | null;
};
type Token = {
  token: string;
  short_code?: string;
  expires_at: string;
  /** Seconds left by the server's clock. */
  expires_in?: number;
  /** When it ends by this device's clock, whatever time it thinks it is. */
  deadline: number;
  status: string;
  tier?: string | null;
  use?: Use;
};
/** The counter may confirm in the last second: keep asking a little longer. */
const LATE_MS = 20000;
const deadlineOf = (code: { expires_at: string; expires_in?: number }) =>
  typeof code.expires_in === "number"
    ? Date.now() + code.expires_in * 1000
    : new Date(code.expires_at).getTime();
const secondsTo = (deadline: number) =>
  Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
export default function BenefitCode({
  benefitId,
  verified,
  inReview = false,
  atHome = false,
}: {
  benefitId: string;
  verified: boolean;
  /** Already sent their data: they only wait. */
  inReview?: boolean;
  /** The business goes to the driver: there is no counter to be at. */
  atHome?: boolean;
}) {
  const [code, setCode] = useState<Token | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [seconds, setSeconds] = useState(0),
    [copied, setCopied] = useState(false),
    // No active membership: the code can't be made, so pay right here.
    [needsMembership, setNeedsMembership] = useState(false);
  useEffect(() => {
    if (!code) return;
    const tick = () => setSeconds(secondsTo(code.deadline));
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [code]);
  useEffect(() => {
    if (!code || code.status === "used") return;
    const controller = new AbortController();
    const poll = async () => {
      if (document.hidden || code.deadline + LATE_MS <= Date.now()) return;
      try {
        const res = await fetch("/api/platform/token?token=" + code.token, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          if (data.status === "used") {
            setCode((c) => (c ? { ...c, status: "used", use: data.use } : c));
            setError("");
          }
        }
      } catch {
        /* A temporary network failure does not invalidate the QR. */
      }
    };
    const timer = setInterval(poll, 4000);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [code]);
  // While the code is on screen the phone must not dim or lock (#7). The
  // Screen Wake Lock API (Safari 16.4+, Chrome) is released by the browser
  // whenever the tab is hidden, so it is asked for again on return. A
  // browser can't raise the brightness; the phone app does.
  const showing = Boolean(code && code.status !== "used" && seconds > 0);
  useEffect(() => {
    if (!showing || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let active = true;
    const request = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (active) lock = next;
        else void next.release();
      } catch {
        /* Low battery mode or not allowed: the code still shows. */
      }
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", request);
      void lock?.release().catch(() => {});
    };
  }, [showing]);
  async function generate() {
    setBusy(true);
    setError("");
    setCopied(false);
    try {
      const res = await fetch("/api/platform/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ benefit_id: benefitId }),
      });
      const data = await res.json();
      if (res.status === 402) {
        setNeedsMembership(true);
        return;
      }
      if (!res.ok) {
        setError(data.error || "No pudimos generar el código.");
        return;
      }
      const deadline = deadlineOf(data);
      setSeconds(secondsTo(deadline));
      setCode({ ...data, deadline });
    } catch {
      setError(
        "No pudimos conectar. Comprueba tu conexión e intenta nuevamente.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (!verified)
    return (
      <section className="rp-qr">
        <QrCode size={32} aria-hidden="true" />
        <h2>{inReview ? "Estamos revisando tu perfil" : "Verifica tu cuenta para usarlo"}</h2>
        <p className="rp-muted">
          {inReview
            ? "Te avisamos apenas esté listo. Mientras tanto puedes explorar los beneficios."
            : "Mientras revisamos tu perfil puedes explorar los beneficios."}
        </p>
        <Link
          href="/driver/verify"
          className={buttonVariants({ size: "lg", className: "w-full" })}
        >
          {inReview ? "Ver estado" : "Verificar mi cuenta"}
        </Link>
      </section>
    );
  // Trying again can't work until next month.
  if (error && !code && /límite de usos de este mes/i.test(error))
    return (
      <section className="rp-qr" aria-live="polite">
        <h2>Ya lo usaste todo este mes</h2>
        <p className="rp-muted">
          Este beneficio tiene un máximo de usos por mes. Vuelve a estar disponible el día 1.
        </p>
        <Link href="/driver/benefits" className={buttonVariants({ size: "lg", className: "w-full" })}>
          Ver otros beneficios
        </Link>
      </section>
    );
  return (
    <section className="rp-qr" aria-live="polite">
      {code?.status === "used" ? (
        <>
          <CheckCircle2
            size={48}
            className="text-[var(--rp-green-text)]"
            aria-hidden="true"
          />
          <h2>Beneficio confirmado</h2>
          <p className="rp-muted">
            {code.use?.savings_amount
              ? "Ahorraste $" + code.use.savings_amount.toFixed(2) + ". Ya está en tu actividad."
              : "El comercio lo registró en tu actividad."}
          </p>
          <Link
            href="/driver/history"
            className={buttonVariants({
              variant: "secondary",
              size: "lg",
              className: "w-full",
            })}
          >
            Ver actividad
          </Link>
        </>
      ) : code && seconds > 0 ? (
        <>
          <h2>{atHome ? "Muéstralo a quien te atiende" : "Muéstralo en el comercio"}</h2>
          {code.tier && <span className="rp-badge">{code.tier}</span>}
          <div className="rp-qr-canvas">
            <QRCode
              value={code.token}
              size={300}
              level="M"
              title="Código de un solo uso para este beneficio"
            />
          </div>
          <p className="rp-muted">
            Vence en{" "}
            <strong>
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
            </strong>
            . Si la cámara falla, dicta este código:
          </p>
          <code className="rp-short-code">{code.short_code || code.token}</code>
          <Button
            variant="ghost"
            size="md"
            leftIcon={<Copy aria-hidden="true" />}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(
                  code.short_code || code.token,
                );
                setCopied(true);
              } catch {
                setError("Selecciona y copia el código que aparece arriba.");
              }
            }}
          >
            {copied ? "Código copiado" : "Copiar código"}
          </Button>
        </>
      ) : needsMembership ? (
        <>
          <QrCode size={32} aria-hidden="true" />
          <h2>Activa tu membresía para usarlo</h2>
          <p className="rp-muted">
            $15 al mes, o $150 por un año. Pagas con Yappy y lo usas al momento.
          </p>
          <Link
            href="/driver/membership#pagar"
            className={buttonVariants({ size: "lg", className: "w-full" })}
          >
            Activar membresía
          </Link>
        </>
      ) : (
        <>
          <h2>{code ? "Tu código venció" : atHome ? "¿Ya llegaron?" : "¿Ya estás en el comercio?"}</h2>
          <p className="rp-muted">
            {code
              ? "Genera uno nuevo cuando te atiendan."
              : "Genera tu código cuando te atiendan. Dura dos minutos y sirve una sola vez."}
          </p>
          <Button
            size="lg"
            className="w-full"
            onClick={generate}
            loading={busy}
          >
            {code ? "Generar nuevo código" : "Generar mi código"}
          </Button>
        </>
      )}
      {error && (
        <p className="rp-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
