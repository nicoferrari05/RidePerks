"use client";
import LocationPicker from "@/components/platform/map/LocationPicker";
import BranchesEditor from "@/components/platform/map/BranchesEditor";
import { readBranches } from "@/lib/platform/map-area";
import { useActionState } from "react";
import {
  saveBusiness,
  saveBenefit,
  reviewVerification,
  toggleRecord,
  setDriverStatus,
  closeProfile,
  setCatalogLive,
  setBusinessPin,
  setTestFlag,
} from "@/lib/platform/admin-actions";
import { Feedback } from "./Forms";
import {
  categories,
  dateLabel,
  type Business,
  type Benefit,
} from "@/lib/platform/types";
import { Button } from "@/components/ui/button";
function Input({
  name,
  label,
  value = "",
  type = "text",
  required = true,
}: {
  name: string;
  label: string;
  value?: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <div className="rp-field">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        type={type}
        defaultValue={value}
        required={required}
        step={type === "number" ? "0.01" : undefined}
      />
    </div>
  );
}
function Textarea({
  name,
  label,
  value = "",
}: {
  name: string;
  label: string;
  value?: string;
}) {
  return (
    <div className="rp-field">
      <label htmlFor={name}>{label}</label>
      <textarea id={name} name={name} defaultValue={value} required />
    </div>
  );
}
function Category({ value }: { value?: string }) {
  return (
    <div className="rp-field">
      <label htmlFor="category">Categoría</label>
      <select id="category" name="category" defaultValue={value || "otros"}>
        {Object.entries(categories).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}
export function BusinessForm({
  business: b,
  accounts,
}: {
  business?: Business;
  accounts: { id: string; full_name: string; phone: string; role: string }[];
}) {
  const [state, action, pending] = useActionState(saveBusiness, {});
  return (
    <form className="rp-form" action={action}>
      <input name="id" type="hidden" value={b?.id || ""} />
      <Input name="name" label="Nombre del comercio" value={b?.name} />
      <Textarea name="description" label="Descripción" value={b?.description} />
      <Category value={b?.category} />
      <Input name="address" label="Dirección en Panamá" value={b?.address} />
      <LocationPicker latitude={b?.latitude} longitude={b?.longitude} />
      <BranchesEditor initial={readBranches(b?.branches)} />
      <Input
        name="phone"
        label="Teléfono"
        type="tel"
        value={b?.phone || ""}
        required={false}
      />
      <div className="rp-field">
        <label htmlFor="owner_user_id">Cuenta responsable (opcional)</label>
        <select
          id="owner_user_id"
          name="owner_user_id"
          defaultValue={b?.owner_user_id || ""}
        >
          <option value="">Vincular una cuenta después</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.full_name || "Sin nombre"} · {account.phone} (
              {account.role === "business" ? "comercio" : "conductor"})
            </option>
          ))}
        </select>
      </div>
      <p className="rp-muted">
        El responsable crea su cuenta en el acceso de Comercios. Después
        selecciónalo aquí por su nombre. El identificador se asigna
        automáticamente; no tienes que escribir ningún código.
      </p>
      {!accounts.length && (
        <p className="rp-muted">
          Aún no hay cuentas responsables. Puedes guardar el comercio ahora y
          vincular una cuenta más adelante.
        </p>
      )}
      <Feedback state={state} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Guardando…" : "Guardar comercio"}
      </Button>
    </form>
  );
}
export function BenefitForm({
  businesses,
  benefit: b,
}: {
  businesses: Pick<Business, "id" | "name">[];
  benefit?: Benefit;
}) {
  const [state, action, pending] = useActionState(saveBenefit, {});
  return (
    <form action={action} className="rp-form">
      <input name="id" type="hidden" value={b?.id || ""} />
      <div className="rp-field">
        <label htmlFor="business_id">Comercio aliado</label>
        <select
          id="business_id"
          name="business_id"
          defaultValue={b?.business_id || ""}
          required
        >
          <option value="" disabled>
            Selecciona el comercio
          </option>
          {businesses.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </div>
      <Input name="title" label="Nombre del beneficio" value={b?.title} />
      <Input
        name="discount_label"
        label="Descuento acordado (ej. 10% en almuerzos)"
        value={b?.discount_label}
      />
      <Textarea name="description" label="Descripción" value={b?.description} />
      <Category value={b?.category} />
      <Textarea
        name="terms"
        label="Condiciones del beneficio"
        value={b?.terms}
      />
      <Input
        name="savings_amount"
        label="Ahorro fijo por uso (USD, opcional)"
        type="number"
        required={false}
        value={b?.savings_amount?.toString()}
      />
      <p className="rp-muted">
        Déjalo vacío para porcentajes o ahorros variables. Solo los montos fijos
        se suman al historial.
      </p>
      <Input
        name="monthly_limit"
        label="Máximo de usos al mes (opcional)"
        type="number"
        required={false}
        value={b?.monthly_limit?.toString()}
      />
      <Input
        name="valid_from"
        label="Disponible desde (opcional)"
        type="date"
        required={false}
        value={b?.valid_from || ""}
      />
      <Input
        name="valid_until"
        label="Disponible hasta (opcional)"
        type="date"
        required={false}
        value={b?.valid_until || ""}
      />
      <Feedback state={state} />
      <Button type="submit" size="lg" disabled={pending || !businesses.length}>
        {pending ? "Guardando…" : "Guardar beneficio"}
      </Button>
    </form>
  );
}
export function ToggleForm({
  id,
  table,
  active,
}: {
  id: string;
  table: "rp_businesses" | "rp_benefits";
  active: boolean;
}) {
  const [state, action, pending] = useActionState(toggleRecord, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="table" value={table} />
      <input type="hidden" name="active" value={String(!active)} />
      <Button type="submit" variant="secondary" size="md" disabled={pending}>
        {pending ? "Guardando…" : active ? "Pausar" : "Activar"}
      </Button>
      <Feedback state={state} />
    </form>
  );
}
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
  pinSetAt,
}: {
  id: string;
  pinSetAt: string | null;
}) {
  const [state, action, pending] = useActionState(setBusinessPin, {});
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
          {pinSetAt ? "PIN nuevo" : "PIN"} (de 6 a 8 números)
        </label>
        <input
          id={"pin-" + id}
          name="pin"
          inputMode="numeric"
          pattern="[0-9]{6,8}"
          maxLength={8}
          required
          autoComplete="off"
          onInput={(e) => {
            e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "");
          }}
        />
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
