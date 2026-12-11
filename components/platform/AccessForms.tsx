"use client";
import { useActionState, useState } from "react";
import {
  enrollAdmin,
  manageAccess,
  reviewBenefit,
  reviewBusinessChange,
  reviewBenefitRequest,
  creditPayment,
} from "@/lib/platform/access-actions";
import { Feedback } from "./Forms";
import { Button } from "@/components/ui/button";
import { KIND_LABEL } from "@/lib/platform/access-labels";
export function AdminIdentity() {
  const [state, action, pending] = useActionState(enrollAdmin, {});
  return (
    <form action={action} className="rp-form">
      <p className="rp-muted">
        Inicia sesión con tu cuenta personal de RidePerks en otra pestaña.
        Vincularla requiere además esta sesión administrativa. Los nuevos
        cambios quedarán atribuidos a esa cuenta.
      </p>
      <Feedback state={state} />
      <Button type="submit" variant="secondary" size="md" disabled={pending}>
        Vincular mi identidad administrativa
      </Button>
    </form>
  );
}
const panamaDate = (iso: string) =>
  new Date(iso).toLocaleDateString("es-PA", {
    timeZone: "America/Panama",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

// What the driver has right now, in plain words, before any change.
export function AccessSummary({
  status,
  lifetime,
  validUntil,
  paidUntil,
  grants,
  now,
}: {
  now: number;
  status?: string;
  lifetime: boolean;
  validUntil: string | null;
  paidUntil: string | null;
  grants: { id: string; kind: string; ends_at: string | null; lifetime: boolean; reason: string }[];
}) {
  const active = lifetime || (validUntil ? new Date(validUntil).getTime() > now : false);
  const paidActive = paidUntil ? new Date(paidUntil).getTime() > now : false;
  const blocked = status === "suspended" || status === "cancelled";
  return (
    <div className="rp-stack">
      <ul className="rp-admin-facts">
        <li data-ok={blocked ? undefined : ""}>
          {status === "suspended"
            ? "Suspendido"
            : status === "cancelled"
              ? "Cancelado"
              : "Sin bloqueos"}
        </li>
        <li data-ok={active && !blocked ? "" : undefined}>
          {blocked
            ? "Sin acceso a beneficios"
            : lifetime
              ? "Acceso de por vida"
              : active && validUntil
                ? "Acceso hasta el " + panamaDate(validUntil)
                : "Sin acceso: no tiene membresía"}
        </li>
        <li data-ok="">
          {paidActive && paidUntil
            ? "Pagó hasta el " + panamaDate(paidUntil)
            : paidUntil
              ? "Su último pago venció el " + panamaDate(paidUntil)
              : "Nunca ha pagado"}
        </li>
      </ul>
      {grants.length > 0 && (
        <p className="rp-muted">Acceso regalado vigente:</p>
      )}
      {grants.length > 0 && (
        <div className="rp-list">
          {grants.map((g) => (
            <article className="rp-list-row" key={g.id}>
              <div>
                <p>
                  {KIND_LABEL[g.kind] ?? g.kind}
                  {" · "}
                  {g.lifetime || !g.ends_at
                    ? "sin vencimiento"
                    : "hasta el " + panamaDate(g.ends_at)}
                </p>
                <p className="rp-muted">{g.reason}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

type Choice =
  | "extension"
  | "courtesy"
  | "trial"
  | "lifetime"
  | "reset"
  | "suspend"
  | "cancel"
  | "resume";
const CHOICES: Record<
  Choice,
  { label: string; action: string; kind: string; help: string; button: string }
> = {
  extension: {
    label: "Regalar días o meses",
    action: "grant",
    kind: "extension",
    help: "Se suman al final de su acceso actual (o desde hoy, si no tiene).",
    button: "Regalar tiempo",
  },
  courtesy: {
    label: "Dar acceso gratis hasta una fecha",
    action: "grant",
    kind: "courtesy",
    help: "Para cortesías y promociones. Termina al final de ese día, hora de Panamá.",
    button: "Dar acceso",
  },
  trial: {
    label: "Prueba gratuita hasta una fecha",
    action: "grant",
    kind: "trial",
    help: "Igual que la cortesía, pero queda registrada como prueba gratuita.",
    button: "Dar prueba gratuita",
  },
  lifetime: {
    label: "Dar acceso de por vida",
    action: "grant",
    kind: "lifetime",
    help: "No vence nunca y la persona ya no puede pagar. Se quita con «Volver a cuenta regular».",
    button: "Dar acceso de por vida",
  },
  reset: {
    label: "Volver a cuenta regular",
    action: "reset",
    kind: "trial",
    help: "Quita todo el acceso regalado (de por vida, pruebas, cortesías, días extra y días ganados con puntos o referidos) y retira cualquier bloqueo. Lo que pagó no se toca: si tiene membresía pagada, la conserva hasta que venza. Después puede pagar como cualquier conductor.",
    button: "Volver a cuenta regular",
  },
  suspend: {
    label: "Suspender acceso",
    action: "suspend",
    kind: "trial",
    help: "Bloquea los beneficios hasta que quites el bloqueo. No borra pagos ni devuelve dinero, y su tiempo sigue corriendo.",
    button: "Suspender",
  },
  cancel: {
    label: "Cancelar acceso",
    action: "cancel",
    kind: "trial",
    help: "Igual que suspender, pero queda registrado como cancelación.",
    button: "Cancelar acceso",
  },
  resume: {
    label: "Quitar suspensión o cancelación",
    action: "resume",
    kind: "trial",
    help: "Devuelve el acceso que ya tenía. No regala tiempo nuevo.",
    button: "Quitar bloqueo",
  },
};

export function AccessForm({
  driverId,
  lifetime,
  blocked,
}: {
  driverId: string;
  lifetime: boolean;
  blocked: boolean;
}) {
  const [state, action, pending] = useActionState(manageAccess, {});
  const [choice, setChoice] = useState<Choice | "">("");
  const picked = choice ? CHOICES[choice] : null;
  return (
    <form className="rp-form" action={action}>
      <input name="driver_id" type="hidden" value={driverId} />
      <input name="action" type="hidden" value={picked?.action ?? ""} />
      <input name="kind" type="hidden" value={picked?.kind ?? ""} />
      <label className="rp-field">
        ¿Qué quieres hacer?
        <select
          required
          value={choice}
          onChange={(e) => setChoice(e.target.value as Choice | "")}
        >
          <option value="" disabled>
            Elige una opción
          </option>
          <optgroup label="Dar acceso">
            <option value="extension" disabled={lifetime}>
              {CHOICES.extension.label}
            </option>
            <option value="courtesy">{CHOICES.courtesy.label}</option>
            <option value="trial">{CHOICES.trial.label}</option>
            <option value="lifetime" disabled={lifetime}>
              {CHOICES.lifetime.label}
            </option>
          </optgroup>
          <optgroup label="Quitar acceso">
            <option value="reset">{CHOICES.reset.label}</option>
            <option value="suspend">{CHOICES.suspend.label}</option>
            <option value="cancel">{CHOICES.cancel.label}</option>
            <option value="resume" disabled={!blocked}>
              {CHOICES.resume.label}
            </option>
          </optgroup>
        </select>
      </label>
      {picked && <p className="rp-muted">{picked.help}</p>}
      <label
        className="rp-field"
        hidden={choice !== "courtesy" && choice !== "trial"}
      >
        Válido hasta (fin del día, hora de Panamá)
        <input
          name="end"
          type="date"
          required={choice === "courtesy" || choice === "trial"}
        />
      </label>
      <div
        className="rp-grid"
        style={choice === "extension" ? undefined : { display: "none" }}
      >
        <label className="rp-field">
          Días
          <input name="days" type="number" min="0" max="3660" defaultValue="0" />
        </label>
        <label className="rp-field">
          Meses
          <input name="months" type="number" min="0" max="120" defaultValue="0" />
        </label>
      </div>
      <label className="rp-field" hidden={!picked}>
        Motivo (queda en el historial)
        <textarea name="reason" required minLength={3} maxLength={1000} />
      </label>
      <Feedback state={state} />
      <Button type="submit" size="lg" disabled={pending || !picked}>
        {pending ? "Guardando…" : (picked?.button ?? "Aplicar cambio")}
      </Button>
    </form>
  );
}
export function BenefitReview({ id }: { id: string }) {
  const [state, action, pending] = useActionState(reviewBenefit, {});
  return (
    <form action={action} className="rp-form">
      <input name="id" type="hidden" value={id} />
      <label className="rp-field">
        Observaciones
        <textarea name="notes" maxLength={1000} />
      </label>
      <Feedback state={state} />
      <div className="rp-actions">
        <Button
          type="submit"
          size="lg"
          name="decision"
          value="approve"

          disabled={pending}
        >
          Aprobar propuesta
        </Button>
        <Button
          type="submit"
          variant="secondary"
          size="md"
          name="decision"
          value="return"

          disabled={pending}
        >
          Devolver para corregir
        </Button>
      </div>
    </form>
  );
}
export function BusinessChangeReview({ id }: { id: string }) {
  const [state, action, pending] = useActionState(reviewBusinessChange, {});
  return (
    <form action={action} className="rp-form">
      <input name="id" type="hidden" value={id} />
      <label className="rp-field">
        Observaciones
        <textarea name="notes" maxLength={1000} />
      </label>
      <Feedback state={state} />
      <div className="rp-actions">
        <Button
          type="submit"
          size="lg"
          name="decision"
          value="approve"

          disabled={pending}
        >
          Aprobar cambio
        </Button>
        <Button
          type="submit"
          variant="secondary"
          size="md"
          name="decision"
          value="return"

          disabled={pending}
        >
          Devolver
        </Button>
      </div>
    </form>
  );
}
export function BenefitRequestReview({ id }: { id: string }) {
  const [state, action, pending] = useActionState(reviewBenefitRequest, {});
  return (
    <form action={action} className="rp-form">
      <input name="id" type="hidden" value={id} />
      <label className="rp-field">
        Motivo (obligatorio si no la apruebas)
        <textarea name="notes" maxLength={1000} />
      </label>
      <Feedback state={state} />
      <div className="rp-actions">
        <Button
          type="submit"
          size="lg"
          name="decision"
          value="approve"
          disabled={pending || Boolean(state.success)}
        >
          Aprobar solicitud
        </Button>
        <Button
          type="submit"
          variant="secondary"
          size="md"
          name="decision"
          value="reject"
          disabled={pending || Boolean(state.success)}
        >
          No aprobar
        </Button>
      </div>
    </form>
  );
}
export function CreditPayment({ order }: { order: string }) {
  const [state, action, pending] = useActionState(creditPayment, {});
  return (
    <details>
      <summary className="rp-text-link">Acreditar manualmente →</summary>
      <form action={action} className="rp-form mt-3">
        <input name="order" type="hidden" value={order} />
        <label className="rp-field">
          Motivo (por ejemplo, comprobante de Yappy)
          <textarea name="reason" required minLength={3} maxLength={1000} />
        </label>
        <Feedback state={state} />
        <Button type="submit" variant="secondary" size="md" disabled={pending}>
          {pending ? "Acreditando…" : "Confirmar acreditación"}
        </Button>
      </form>
    </details>
  );
}
