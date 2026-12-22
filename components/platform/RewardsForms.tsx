"use client";
import { useOptimistic, useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  addReferralCode,
  redeemPoints,
  setRankingVisibility,
} from "@/lib/platform/rewards-actions";
import type { ActionState } from "@/lib/platform/types";
import { Feedback } from "./Forms";
import { Wave } from "./Wave";
import { useKeptForm } from "@/lib/use-kept-form";
import { useFormAction } from "@/lib/use-form-action";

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
  const [state, action, pending] = useFormAction(
    redeemPoints,
    // Trying again could spend the points twice: look first.
    "No pudimos confirmar el canje. Recarga la página y revisa tus puntos antes de intentarlo de nuevo.",
  );
  // A canje plays the wave from its button into what it earned; "Listo"
  // folds it back over the options (with the new balance).
  const [seen, setSeen] = useState<ActionState | null>(null);
  const redeemed = seen === state ? undefined : state.redeemed;
  return (
    <Wave
      show={Boolean(redeemed)}
      done={
        redeemed && <RedeemDone {...redeemed} onDone={() => setSeen(state)} />
      }
    >
      <form action={action} className="rp-redeem">
        {options.map((o) => {
          const short = o.cost - balance;
          const n = (v: number) => v.toLocaleString("es-PA");
          return (
            <div className="rp-redeem-row" key={o.days}>
              <div>
                <strong>{o.days} días gratis</strong>
                <span className="rp-muted">
                  {n(o.cost)} puntos
                  {canRedeem && short > 0 ? " · te faltan " + n(short) : ""}
                </span>
                {canRedeem && short > 0 && (
                  <span
                    className="rp-redeem-progress"
                    role="progressbar"
                    aria-label={"Progreso hacia " + o.days + " días gratis"}
                    aria-valuemin={0}
                    aria-valuemax={o.cost}
                    aria-valuenow={Math.max(0, balance)}
                  >
                    <span
                      style={{
                        width: (100 * Math.max(0, balance)) / o.cost + "%",
                      }}
                    />
                  </span>
                )}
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
        <Feedback state={{ error: state.error }} />
      </form>
    </Wave>
  );
}

function RedeemDone({
  days,
  until,
  onDone,
}: {
  days: number;
  until: string;
  onDone: () => void;
}) {
  return (
    <div className="rp-done rp-redeem-done" role="status">
      <span className="rp-done-check" aria-hidden="true">
        <Check strokeWidth={2.5} />
      </span>
      <h3>{days} días gratis</h3>
      <p className="rp-muted">Tu membresía ahora vence el {until}.</p>
      <div className="rp-done-actions">
        <Button onClick={onDone}>Listo</Button>
      </div>
    </div>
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
      <div
        className="rp-invite-code"
        aria-label={"Tu código: " + code.split("").join(" ")}
      >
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
  const [state, action, pending] = useFormAction(addReferralCode);
  const kept = useKeptForm(action, state, true);
  return (
    <form {...kept} className="rp-form">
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

/** Whether the driver of the month shows their name: a switch, like Cuenta. */
export function RankingToggle({ show }: { show: boolean }) {
  const [state, action, pending] = useFormAction(setRankingVisibility);
  const [shown, setShown] = useOptimistic(show);
  return (
    <form
      action={(form) => {
        setShown(!show);
        action(form);
      }}
      className="rp-form"
    >
      <input type="hidden" name="show" value={show ? "false" : "true"} />
      <div className="rp-switch-row">
        <div>
          <strong>Mostrar mi nombre si gano</strong>
          <span className="rp-muted">
            {shown
              ? "Tu nombre y la inicial de tu apellido."
              : "Solo diremos que ganó un conductor."}
          </span>
        </div>
        <button
          type="submit"
          role="switch"
          aria-checked={shown}
          aria-label="Mostrar mi nombre si gano"
          className="rp-switch"
          disabled={pending}
        >
          <span aria-hidden="true" />
        </button>
      </div>
      {state.error && <Feedback state={state} />}
    </form>
  );
}
