"use client";
import { useActionState, useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  addReferralCode,
  redeemPoints,
  setRankingVisibility,
} from "@/lib/platform/rewards-actions";
import { Feedback } from "./Forms";

// Recompensas: the interactive pieces (RewardsView renders the rest).

export function RedeemOptions({
  balance,
  canRedeem,
  options,
}: {
  balance: number;
  canRedeem: boolean;
  options: readonly { days: number; cost: number }[];
}) {
  const [state, action, pending] = useActionState(redeemPoints, {});
  return (
    <form action={action} className="rp-redeem">
      {options.map((o) => {
        const short = o.cost - balance;
        return (
          <div className="rp-redeem-row" key={o.days}>
            <div>
              <strong>{o.days} días gratis</strong>
              <span className="rp-muted">
                {o.cost} puntos
                {canRedeem && short > 0 ? " · te faltan " + short : ""}
              </span>
            </div>
            <Button
              type="submit"
              name="days"
              value={String(o.days)}
              variant={short > 0 || !canRedeem ? "secondary" : "default"}
              disabled={pending || short > 0 || !canRedeem}
            >
              Canjear
            </Button>
          </div>
        );
      })}
      <Feedback state={state} />
    </form>
  );
}

export function ShareInvite({ code, link }: { code: string; link: string }) {
  const [copied, setCopied] = useState(false);
  const text =
    "Te invito a RidePerks, el club de beneficios para conductores en Panamá. Regístrate con mi código " +
    code +
    ": " +
    link;
  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "RidePerks", text });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="rp-invite">
      <div className="rp-invite-code" aria-label={"Tu código: " + code.split("").join(" ")}>
        {code}
      </div>
      <Button type="button" size="lg" onClick={() => void share()}>
        {copied ? (
          <>
            <Check size={18} aria-hidden="true" /> Copiado
          </>
        ) : (
          <>
            <Share2 size={18} aria-hidden="true" /> Compartir invitación
          </>
        )}
      </Button>
      <button
        type="button"
        className="rp-text-link"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
          } catch {}
        }}
      >
        <Copy size={16} aria-hidden="true" /> Copiar enlace
      </button>
      <p className="rp-muted" aria-live="polite">
        {copied ? "Listo, pégalo en WhatsApp o donde quieras." : link}
      </p>
    </div>
  );
}

export function AddReferralCode() {
  const [state, action, pending] = useActionState(addReferralCode, {});
  return (
    <form action={action} className="rp-form">
      <div className="rp-field">
        <label htmlFor="code">Código de quien te invitó</label>
        <input
          id="code"
          name="code"
          required
          maxLength={12}
          autoComplete="off"
          autoCapitalize="characters"
        />
      </div>
      <Feedback state={state} />
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Guardando…" : "Guardar código"}
      </Button>
    </form>
  );
}

export function RankingToggle({ show }: { show: boolean }) {
  const [state, action, pending] = useActionState(setRankingVisibility, {});
  return (
    <form action={action} className="rp-form">
      <input type="hidden" name="show" value={show ? "false" : "true"} />
      <p className="rp-muted">
        {show
          ? "Si ganas, mostraremos tu nombre y la inicial de tu apellido."
          : "Si ganas, no mostraremos tu nombre: solo que ganó un conductor."}
      </p>
      <Feedback state={state} />
      <Button type="submit" variant="secondary" disabled={pending}>
        {show ? "No mostrar mi nombre" : "Mostrar mi nombre si gano"}
      </Button>
    </form>
  );
}
