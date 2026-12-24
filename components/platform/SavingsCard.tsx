"use client";
import { useState } from "react";
import { Share2 } from "lucide-react";
import { money, MEMBERSHIP_PRICE_USD } from "@/lib/platform/types";

type Savings = { total: number; count: number };

// Inicio's one dark card: what the driver has saved, this month or in total,
// measured against the membership price.
export default function SavingsCard({
  monthly,
  total,
  member = true,
}: {
  monthly: Savings;
  total: Savings;
  /** False until they pay for the first time: there's no membership to talk about. */
  member?: boolean;
}) {
  const [tab, setTab] = useState<"monthly" | "total">("monthly");
  const active = tab === "monthly" ? monthly : total;
  const ratio = active.total / MEMBERSHIP_PRICE_USD;
  const progressPct = Math.max(0, Math.min(ratio, 1)) * 100;
  const [sharing, setSharing] = useState<"idle" | "busy" | "saved" | "error">("idle");
  // "Compartir mi ahorro": the image comes from /driver/share-card (made
  // from the driver's own data on the server).
  async function share() {
    setSharing("busy");
    try {
      const response = await fetch("/driver/share-card", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const file = new File([await response.blob()], "rideperks-ahorro.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: "Mi ahorro con RidePerks" });
        } catch (e) {
          if (!(e instanceof DOMException && e.name === "AbortError")) throw e;
        }
        setSharing("idle");
        return;
      }
      const url = URL.createObjectURL(file);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setSharing("saved");
    } catch {
      setSharing("error");
    }
  }
  return (
    <section className="rp-hero" aria-label="Ahorro registrado">
      <div className="rp-segmented" role="tablist" aria-label="Periodo">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "monthly"}
          onClick={() => setTab("monthly")}
        >
          Este mes
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "total"}
          onClick={() => setTab("total")}
        >
          Total
        </button>
      </div>
      <p className="rp-hero-label">Ahorraste</p>
      <p className="rp-hero-value">{money(active.total)}</p>
      <p className="rp-hero-label">
        {active.count}{" "}
        {active.count === 1 ? "beneficio usado" : "beneficios usados"}
      </p>
      <div
        className="rp-progress"
        role="progressbar"
        aria-label="Avance hacia el precio de la membresía"
        aria-valuenow={Math.round(progressPct)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="rp-progress-bar" style={{ width: progressPct + "%" }} />
      </div>
      {/* Two lines tall either way, so switching periods moves nothing. */}
      <p className="rp-progress-label" style={{ minHeight: "3em" }}>
        {!member && active.total === 0 ? (
          "Aquí verás lo que ahorras con tu membresía."
        ) : ratio >= 1 ? (
          <>
            Tu membresía se pagó sola <strong>{ratio.toFixed(1)}x</strong>.
          </>
        ) : (
          <>
            Te faltan{" "}
            <strong>{money(MEMBERSHIP_PRICE_USD - active.total)}</strong> para
            que tu membresía se pague sola.
          </>
        )}
      </p>
      {total.total > 0 && (
        <div className="rp-hero-foot">
          <span aria-live="polite">
            {sharing === "saved"
              ? "Imagen descargada."
              : sharing === "error"
                ? "No pudimos crear la imagen."
                : ""}
          </span>
          <button
            type="button"
            className="rp-hero-share"
            onClick={() => void share()}
            disabled={sharing === "busy"}
          >
            <Share2 size={16} aria-hidden="true" />
            {sharing === "busy" ? "Creando…" : "Compartir mi ahorro"}
          </button>
        </div>
      )}
    </section>
  );
}
