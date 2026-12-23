"use client";
import {
  createStaffInvite,
  acceptStaffInvite,
  removeStaff,
} from "@/lib/platform/business-actions";
import { BusinessField } from "@/components/platform/business/current";
import { Feedback } from "./Forms";
import { Button } from "@/components/ui/button";
import { useKeptForm } from "@/lib/use-kept-form";
import { useFormAction } from "@/lib/use-form-action";
export function StaffInvite() {
  const [state, action, pending] = useFormAction(createStaffInvite);
  const kept = useKeptForm(action, state);
  return (
    <form {...kept} className="rp-form">
      <BusinessField />
      <p className="rp-muted">
        Comparte este enlace con el empleado. Primero crea su propia cuenta de
        comercio y luego abre el enlace, o lo pega en Escanear. Vence en 48
        horas y solo puede usarse una vez.
      </p>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Creando…" : "Crear invitación para personal"}
      </Button>
      {state.error && (
        <p role="alert" className="rp-error">
          {state.error}
        </p>
      )}
      {state.success && (
        <label className="rp-field">
          Enlace de invitación
          <input
            aria-label="Enlace de invitación"
            readOnly
            value={
              typeof window === "undefined"
                ? state.success
                : window.location.origin + state.success
            }
            onFocus={(e) => e.target.select()}
          />
        </label>
      )}
    </form>
  );
}
export function AcceptInvite({ token }: { token: string }) {
  const [state, action, pending] = useFormAction(acceptStaffInvite);
  const kept = useKeptForm(action, state);
  return (
    <form {...kept} className="rp-form">
      <input type="hidden" name="invite" value={token} />
      <Feedback state={state} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Vinculando…" : "Aceptar acceso como personal"}
      </Button>
    </form>
  );
}
/** For someone whose account has no business yet: paste the owner's link. */
export function JoinAsStaff() {
  const [state, action, pending] = useFormAction(acceptStaffInvite);
  const kept = useKeptForm(action, state, true);
  return (
    <form {...kept} className="rp-panel rp-form">
      <div className="rp-stack tight">
        <h2>¿Trabajas en un comercio?</h2>
        <p className="rp-muted">
          Pega el enlace que te envió el responsable para entrar como personal.
        </p>
      </div>
      <label className="rp-field">
        Enlace de invitación
        <input
          name="invite"
          required
          maxLength={2000}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
      </label>
      <Feedback state={state} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Vinculando…" : "Unirme al comercio"}
      </Button>
    </form>
  );
}
export function RemoveStaff({ id }: { id: string }) {
  const [state, action, pending] = useFormAction(removeStaff);
  return (
    <form action={action}>
      <BusinessField />
      <input type="hidden" name="user_id" value={id} />
      <Button type="submit" variant="secondary" size="md" disabled={pending}>
        Retirar acceso
      </Button>
      <Feedback state={state} />
    </form>
  );
}
