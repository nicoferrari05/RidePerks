"use client";
import { useActionState, useState } from "react";
import { pinInitials, suggestPin } from "@/lib/platform/pin-format";
import {
  reviewVerification,
  setDriverStatus,
  closeProfile,
  setCatalogLive,
  setBusinessPin,
  setTestFlag,
} from "@/lib/platform/admin-actions";
import { Feedback } from "./Forms";
import { dateLabel } from "@/lib/platform/types";
import { Button } from "@/components/ui/button";
// "[PRUEBA]" businesses and the testers who still see them.
export function TestFlagForm({
  id,
  kind,
  on,
}: {
  id: string;
  kind: "business" | "tester";
  on: boolean;
}) {
  const [state, action, pending] = useActionState(setTestFlag, {});
  const label =
    kind === "business"
      ? on
        ? "Mostrar a todos"
        : "Marcar como prueba"
      : on
        ? "Quitar comercios de prueba"
        : "Ver comercios de prueba";
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="on" value={String(!on)} />
      <Button type="submit" variant="secondary" size="md" disabled={pending}>
        {pending ? "Guardando…" : label}
      </Button>
      <Feedback state={state} />
    </form>
  );
}
export function ReviewForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(reviewVerification, {});
  return (
    <form action={action} className="rp-form mt-4">
      <input type="hidden" name="id" value={id} />
      <div className="rp-field">
        <label htmlFor={"notes-" + id}>Mensaje para el conductor</label>
        <textarea id={"notes-" + id} name="notes" maxLength={1000} />
      </div>
      <Feedback state={state} />
      <div className="rp-actions">
        <Button
          type="submit"
          size="lg"
          name="approved"
          value="true"

          disabled={pending}
        >
          Aprobar verificación
        </Button>
        <Button
          type="submit"
          variant="secondary"
          size="md"
          name="approved"
          value="false"

          disabled={pending}
        >
          Solicitar corrección
        </Button>
      </div>
    </form>
  );
}
export function DriverStatusForm({
  id,
  suspended,
}: {
  id: string;
  suspended: boolean;
}) {
  const [state, action, pending] = useActionState(setDriverStatus, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input
        type="hidden"
        name="status"
        value={suspended ? "pending" : "suspended"}
      />
      <Button type="submit" variant="secondary" size="md" disabled={pending}>
        {suspended ? "Reactivar para revisión" : "Suspender cuenta"}
      </Button>
      <Feedback state={state} />
    </form>
  );
}
// For privacy/deletion requests: blocks login and scrubs the name, phone and
// platform on this profile. Redemptions and payments already on record are
// never touched, so a business's stats and RidePerks' own audit trail don't
// lose data because someone closed their account.
export function CloseProfileForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(closeProfile, {});
  return (
    <details className="mt-3">
      <summary className="rp-text-link">Cerrar cuenta (privacidad) →</summary>
      <form
        action={action}
        className="rp-form mt-3"
        onSubmit={(e) => {
          if (
            !confirm(
              "Esto bloquea el inicio de sesión y borra el nombre, teléfono y plataforma de esta cuenta. Los canjes y pagos ya registrados se conservan sin cambios. ¿Continuar?",
            )
          )
            e.preventDefault();
        }}
      >
        <input type="hidden" name="id" value={id} />
        <div className="rp-field">
          <label htmlFor={"close-reason-" + id}>Motivo del cierre</label>
          <textarea
            id={"close-reason-" + id}
            name="reason"
            maxLength={1000}
            required
          />
        </div>
        <Feedback state={state} />
        <Button type="submit" variant="secondary" size="md" disabled={pending}>
          {pending ? "Cerrando…" : "Confirmar cierre de cuenta"}
        </Button>
      </form>
    </details>
  );
}
// Staff PIN for on-site scanning without an account. The admin types it;
// nothing here generates one.
export function BusinessPinForm({
  id,
  name,
  pinSetAt,
}: {
  id: string;
  /** For the suggested PIN's initials. */
  name: string;
  pinSetAt: string | null;
}) {
  const [state, action, pending] = useActionState(setBusinessPin, {});
  const [pin, setPin] = useState("");
  return (
    <form action={action} className="rp-form">
      <input type="hidden" name="id" value={id} />
      <h3>PIN para escanear sin cuenta</h3>
      <p className="rp-muted">
        {pinSetAt
          ? "PIN configurado el " + dateLabel(pinSetAt) + "."
          : "Este comercio todavía no tiene PIN."}{" "}
        El personal lo escribe en Iniciar sesión → PIN y puede registrar canjes
        sin cuenta. Cambiarlo o quitarlo cierra la sesión de todos los
        dispositivos que usaban el anterior.
      </p>
      <div className="rp-field">
        <label htmlFor={"pin-" + id}>
          {pinSetAt ? "PIN nuevo" : "PIN"}
        </label>
        <div className="rp-admin-pin-row">
          <input
            id={"pin-" + id}
            name="pin"
            value={pin}
            onChange={(e) =>
              setPin(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
            }
            pattern="[A-Z0-9]{10}"
            minLength={10}
            maxLength={10}
            required
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder={pinInitials(name) + "RP······"}
          />
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={() => setPin(suggestPin(name))}
          >
            Sugerir
          </Button>
        </div>
        <p className="rp-admin-hint">
          Iniciales del comercio + RP + 6 letras o números al azar, por
          ejemplo {pinInitials(name)}RP7K4QM2. «Sugerir» lo arma por ti; puedes
          cambiarlo. No distingue mayúsculas.
        </p>
      </div>
      <Feedback state={state} />
      <div className="rp-actions">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Guardando…" : pinSetAt ? "Cambiar PIN" : "Guardar PIN"}
        </Button>
        {pinSetAt && (
          <Button
            type="submit"
            variant="secondary"
            size="md"
            name="remove"
            value="true"
            formNoValidate

            disabled={pending}
            onClick={(e) => {
              if (
                !confirm(
                  "Los dispositivos que usan este PIN dejarán de registrar canjes. ¿Quitar el PIN?",
                )
              )
                e.preventDefault();
            }}
          >
            Quitar PIN
          </Button>
        )}
      </div>
    </form>
  );
}
export function CatalogToggle({ live }: { live: boolean }) {
  const [state, action, pending] = useActionState(setCatalogLive, {});
  return (
    <form action={action} className="rp-panel rp-stack">
      <input type="hidden" name="live" value={String(!live)} />
      <h2>Catálogo para conductores: {live ? "visible" : "oculto"}</h2>
      <p className="rp-muted">
        Oculto, los conductores ven «Próximamente» en Beneficios y Comercios.
        Actívalo cuando haya beneficios aprobados para publicar.
      </p>
      <Feedback state={state} />
      <Button type="submit" variant="secondary" size="md" disabled={pending}>
        {live ? "Ocultar catálogo" : "Publicar catálogo"}
      </Button>
    </form>
  );
}
