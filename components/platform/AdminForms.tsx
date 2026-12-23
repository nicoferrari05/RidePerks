"use client";
import { useState } from "react";
import { pinInitials, suggestPin } from "@/lib/platform/pin-format";
import {
  setDriverStatus,
  setCatalogLive,
  setBusinessPin,
  setTestFlag,
} from "@/lib/platform/admin-actions";
import { Feedback } from "./Forms";
import { Said } from "./admin/status";
import { Button } from "@/components/ui/button";
import { useKeptForm } from "@/lib/use-kept-form";
import { useFormAction } from "@/lib/use-form-action";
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
  const [state, action, pending] = useFormAction(setTestFlag);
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
      <Said state={state} />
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
  const [state, action, pending] = useFormAction(setDriverStatus);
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
      <Said state={state} />
    </form>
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
  const [state, action, pending] = useFormAction(setBusinessPin);
  const kept = useKeptForm(action, state);
  const [pin, setPin] = useState("");
  return (
    <form {...kept} className="rp-form">
      <input type="hidden" name="id" value={id} />
      <p className="rp-muted">
        El personal escanea con él, sin cuenta: Iniciar sesión → PIN.
        {pinSetAt && " Si lo cambias o lo quitas, los teléfonos que usan el anterior se desconectan."}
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
          10 letras o números. «Sugerir» arma uno por ti.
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
  const [state, action, pending] = useFormAction(setCatalogLive);
  return (
    <form action={action} className="rp-admin-setting">
      <input type="hidden" name="live" value={String(!live)} />
      <div>
        <h2>Catálogo {live ? "visible" : "oculto"}</h2>
        <p className="rp-muted">
          {live
            ? "Si lo ocultas, los conductores ven «Próximamente»."
            : "Los conductores ven «Próximamente» en Beneficios y Comercios."}
        </p>
      </div>
      <Said state={state} />
      <Button type="submit" variant="secondary" size="md" disabled={pending}>
        {live ? "Ocultar catálogo" : "Publicar catálogo"}
      </Button>
    </form>
  );
}
