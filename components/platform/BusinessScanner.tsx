"use client";
import { useRef, useState, useEffect } from "react";
import { money } from "@/lib/platform/types";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
type Result = {
  driver_name: string;
  benefit_title: string;
  discount_label: string;
  terms?: string;
  expires_at?: string;
  token?: string;
};
type Scanner = { stop: () => Promise<void>; clear: () => void };
/** Turns a camera off. The library throws when it isn't running (yet). */
async function release(s: Scanner) {
  try {
    await s.stop();
    s.clear();
  } catch {}
}
// Account mode (owner/staff): consult first, then confirm. PIN mode (on-site
// staff without an account): the camera opens on arrival and a scan
// registers the use immediately.
export default function BusinessScanner({ pin = false }: { pin?: boolean }) {
  const router = useRouter();
  const [token, setToken] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [result, setResult] = useState<Result | null>(null),
    [camera, setCamera] = useState(false);
  const [preview, setPreview] = useState<Result | null>(null);
  const scanner = useRef<Scanner | null>(null);
  // Leaving the page turns the camera off, also when it was still opening:
  // start() sees that it's no longer the current one and closes it itself.
  useEffect(
    () => () => {
      const s = scanner.current;
      scanner.current = null;
      if (s) void release(s);
    },
    [],
  );
  useEffect(() => {
    if (!pin) return;
    // Deferred so React's development double-mount doesn't open it twice.
    const timer = setTimeout(() => void start(), 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);
  async function stop() {
    const s = scanner.current;
    scanner.current = null;
    if (s) await release(s);
    setCamera(false);
  }
  async function start() {
    setError("");
    setResult(null);
    setCamera(true);
    let s: Scanner | null = null;
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      // The page was left while this loaded.
      if (!document.getElementById("rp-scanner")) return;
      const reader = new Html5Qrcode("rp-scanner");
      s = reader;
      scanner.current = reader;
      await reader.start(
        { facingMode: "environment" },
        { fps: 8, qrbox: { width: 220, height: 220 } },
        (text) => {
          // The library keeps firing until stopped; act on the first read.
          if (scanner.current !== reader) return;
          void stop();
          setToken(text.trim());
          setPreview(null);
          if (pin) void submit(text.trim());
        },
        () => {},
      );
      // Closed (or left) while the camera was opening: it can't stay on.
      if (scanner.current !== reader) await release(reader);
    } catch {
      if (s && scanner.current !== s) return;
      setError(
        "No pudimos abrir la cámara. Permite el acceso o escribe el código del conductor.",
      );
      await stop();
    }
  }
  async function submit(value: string) {
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch(
        pin
          ? "/api/pin/redeem"
          : preview
            ? "/api/platform/redeem"
            : "/api/platform/preview",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: value.trim() }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No pudimos validar el código.");
        // The PIN was changed or removed: back to the PIN screen.
        if (pin && res.status === 401) router.refresh();
        return;
      }
      if (pin || preview) {
        setResult(data);
        setToken("");
        setPreview(null);
      } else setPreview(data);
    } catch {
      setError(
        "No pudimos conectar. Revisa tu conexión y vuelve a intentarlo.",
      );
    } finally {
      setBusy(false);
    }
  }
  const done = result && (
    <div className="rp-panel rp-stack" role="status">
      <CheckCircle2 size={32} className="text-[var(--rp-green-text)]" />
      <h2>{pin ? "Canje registrado" : "Beneficio confirmado"}</h2>
      <p>
        <strong>{result.driver_name}</strong>
        <br />
        {result.benefit_title}
      </p>
      <p className="rp-success">Aplica: {result.discount_label}</p>
      {pin && result.terms && (
        <p className="rp-muted whitespace-pre-line">{result.terms}</p>
      )}
      <p className="rp-muted">
        Este código quedó registrado y no se puede volver a usar.
      </p>
      {result.token && (
        <PurchaseAmount key={result.token} token={result.token} pin={pin} />
      )}
    </div>
  );
  return (
    <div className="rp-stack">
      {pin && done}
      <div className="rp-panel rp-stack">
        <p className="rp-muted">
          {pin
            ? "Apunta la cámara al QR del conductor: el canje se registra al leerlo."
            : "Escanea el QR del conductor y confirma cuando vayas a aplicar el descuento."}
        </p>
        <div
          id="rp-scanner"
          style={{ display: camera ? "block" : "none", width: "100%" }}
        />
        {camera ? (
          <Button
            variant="secondary"
            size="lg"
            className="w-full"
            onClick={stop}
          >
            Cerrar cámara
          </Button>
        ) : (
          <Button
            size="lg"
            className="w-full"
            onClick={start}
            disabled={busy}
            leftIcon={<Camera aria-hidden="true" />}
          >
            {result ? "Escanear otro QR" : "Escanear QR"}
          </Button>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit(token);
          }}
          className="rp-form"
        >
          <div className="rp-field">
            <label htmlFor="token">¿Falla la cámara? Escribe el código</label>
            <input
              id="token"
              value={token}
              onChange={(e) => {
                setToken(e.target.value);
                setPreview(null);
              }}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="Ej: F3A9B2"
              required
              maxLength={36}
            />
          </div>
          {error && (
            <p className="rp-error" role="alert">
              {error}
            </p>
          )}
          {preview && (
            <section className="rp-stack" aria-live="polite">
              <h3>{preview.driver_name}</h3>
              <p>
                <strong>{preview.benefit_title}</strong> ·{" "}
                {preview.discount_label}
              </p>
              {preview.terms && (
                <p className="rp-muted whitespace-pre-line">{preview.terms}</p>
              )}
              <p className="rp-muted">
                Acceso válido al consultar. Se comprobará nuevamente al
                confirmar.
              </p>
            </section>
          )}
          <Button
            type="submit"
            variant={!pin && preview ? "default" : "secondary"}
            size="lg"
            className="w-full"
            disabled={!token}
            loading={busy}
          >
            {busy
              ? pin
                ? "Registrando…"
                : "Consultando…"
              : pin
                ? "Registrar canje"
                : preview
                  ? "Confirmar y aplicar beneficio"
                  : "Consultar beneficio"}
          </Button>
        </form>
      </div>
      {!pin && done}
    </div>
  );
}

// Optional: what the driver spent, for Actividad → Ventas con RidePerks.
function PurchaseAmount({ token, pin }: { token: string; pin: boolean }) {
  const [amount, setAmount] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState("");
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(pin ? "/api/pin/purchase" : "/api/platform/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, amount }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "No pudimos guardar el monto.");
      else
        setSaved(typeof data.amount === "number" ? money(data.amount) : amount.trim());
    } catch {
      setError("No pudimos conectar. Revisa tu conexión y vuelve a intentarlo.");
    } finally {
      setBusy(false);
    }
  }
  if (saved)
    return <p className="rp-muted">Monto de la compra anotado: {saved}.</p>;
  return (
    <form onSubmit={save} className="rp-form">
      <div className="rp-field">
        <label htmlFor="purchase-amount">Monto de la compra (opcional)</label>
        <input
          id="purchase-amount"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Ej: 25.50"
          autoComplete="off"
          maxLength={10}
          required
        />
        <p className="rp-muted">
          Solo lo ves tú en Actividad, para saber cuánto vendes con RidePerks.
        </p>
      </div>
      {error && (
        <p className="rp-error" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" variant="secondary" size="lg" className="w-full" loading={busy} disabled={!amount}>
        Guardar monto
      </Button>
    </form>
  );
}
