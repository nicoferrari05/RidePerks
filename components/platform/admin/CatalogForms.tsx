"use client";
import { Suspense, use, useEffect, useRef, useState } from "react";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import LocationPicker from "@/components/platform/map/LocationPicker";
import BranchesEditor from "@/components/platform/map/BranchesEditor";
import { readBranches } from "@/lib/platform/map-area";
import {
  saveBusiness,
  saveBenefit,
  setBusinessActive,
  setBenefitActive,
  removeBusiness,
  removeBenefit,
  restoreBusiness,
  restoreBenefit,
} from "@/lib/platform/admin-actions";
import { Feedback } from "@/components/platform/Forms";
import { categories, dateLabel, type Business, type Benefit } from "@/lib/platform/types";
import type { ActionState } from "@/lib/platform/types";
import type { OwnerAccount } from "@/lib/platform/admin-catalog";
import { Button } from "@/components/ui/button";
import { SavingsFields } from "@/components/platform/SavingsFields";
import { useKeptForm } from "@/lib/use-kept-form";
import { useFormAction } from "@/lib/use-form-action";

// Admin → Comercios and Beneficios forms (December 10, 2026). Only the name
// (and, for a benefit, the discount and its business) is required; every
// other field says "Opcional" and can be filled in later.


function Label({
  htmlFor,
  children,
  optional,
}: {
  htmlFor: string;
  children: React.ReactNode;
  optional?: boolean;
}) {
  return (
    <label htmlFor={htmlFor}>
      {children}
      {optional && <span className="rp-admin-optional">Opcional</span>}
    </label>
  );
}

function Text({
  name,
  label,
  value = "",
  optional,
  hint,
  type = "text",
  placeholder,
  maxLength,
  autoFocus,
  inputMode,
}: {
  name: string;
  label: string;
  value?: string | number | null;
  optional?: boolean;
  hint?: string;
  type?: string;
  placeholder?: string;
  maxLength?: number;
  autoFocus?: boolean;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
}) {
  return (
    <div className="rp-field">
      <Label htmlFor={name} optional={optional}>
        {label}
      </Label>
      <input
        id={name}
        name={name}
        type={type}
        defaultValue={value ?? ""}
        required={!optional}
        placeholder={placeholder}
        maxLength={maxLength}
        autoFocus={autoFocus}
        inputMode={inputMode}
        step={type === "number" ? "0.01" : undefined}
        min={type === "number" ? 0 : undefined}
      />
      {hint && <p className="rp-admin-hint">{hint}</p>}
    </div>
  );
}

function LongText({
  name,
  label,
  value = "",
  hint,
  placeholder,
  maxLength,
}: {
  name: string;
  label: string;
  value?: string | null;
  hint?: string;
  placeholder?: string;
  maxLength: number;
}) {
  return (
    <div className="rp-field">
      <Label htmlFor={name} optional>
        {label}
      </Label>
      <textarea
        id={name}
        name={name}
        defaultValue={value ?? ""}
        placeholder={placeholder}
        maxLength={maxLength}
      />
      {hint && <p className="rp-admin-hint">{hint}</p>}
    </div>
  );
}

function CategorySelect({ value }: { value?: string }) {
  return (
    <div className="rp-field">
      <Label htmlFor="category">Categoría</Label>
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

/** First step of a new business: just its name and category. */
export function NewBusinessForm() {
  const [state, action, pending] = useFormAction(saveBusiness);
  const kept = useKeptForm(action, state);
  return (
    <form {...kept} className="rp-form">
      <input type="hidden" name="id" value="" />
      <Text
        name="name"
        label="Nombre del comercio"
        placeholder="Por ejemplo, Auto Centro"
        maxLength={120}
        autoFocus
      />
      <CategorySelect />
      <p className="rp-admin-hint">
        Lo demás lo agregas después. Empieza en pausa: nadie lo ve hasta que lo
        actives.
      </p>
      <Feedback state={state} />
      <Button type="submit" size="lg" loading={pending}>
        Crear comercio
      </Button>
    </form>
  );
}

/**
 * Who runs the business. The name and phone are whatever the person typed at
 * sign-up, so anyone could call themselves "Auto Centro": linking a new
 * account shows its email and sign-up date, and asks to confirm it first.
 */
function OwnerPicker({
  current,
  accounts: loading,
}: {
  current: string;
  accounts: Promise<OwnerAccount[]>;
}) {
  const accounts = use(loading);
  const [picked, setPicked] = useState(current);
  const select = useRef<HTMLSelectElement>(null);
  // If the form is ever reset, follow it, so the details below always
  // describe the account the list shows.
  useEffect(() => {
    const form = select.current?.form;
    if (!form) return;
    const follow = () => setTimeout(() => setPicked(select.current?.value ?? ""), 0);
    // Also now: the list may have been changed before the page was ready.
    follow();
    form.addEventListener("reset", follow);
    return () => form.removeEventListener("reset", follow);
  }, []);
  const account = accounts.find((a) => a.id === picked);
  return (
    <div className="rp-field">
      <Label htmlFor="owner_user_id" optional>
        Cuenta del responsable
      </Label>
      <select
        ref={select}
        id="owner_user_id"
        name="owner_user_id"
        defaultValue={current}
        onChange={(e) => setPicked(e.target.value)}
      >
        <option value="">Sin responsable por ahora</option>
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.full_name || "Sin nombre"}
            {a.email ? " · " + a.email : ""}
          </option>
        ))}
      </select>
      {account && (
        <dl className="rp-admin-owner">
          <div>
            <dt>Correo</dt>
            <dd>{account.email || "No disponible"}</dd>
          </div>
          <div>
            <dt>Teléfono</dt>
            <dd>{account.phone || "Sin teléfono"}</dd>
          </div>
          <div>
            <dt>Se registró</dt>
            <dd>{dateLabel(account.created_at)}</dd>
          </div>
        </dl>
      )}
      {account && picked !== current && (
        <label className="rp-check" key={picked}>
          <input type="checkbox" name="owner_confirmed" value={picked} required />
          <span>
            Confirmé con el comercio, por el teléfono de su contrato, que este
            correo es suyo. Esta cuenta podrá ver sus usos y cambiar sus
            beneficios.
          </span>
        </label>
      )}
      <p className="rp-admin-hint">
        {accounts.length
          ? "¿No aparece? Primero crea su cuenta en la app RidePerks Comercios o en rideperks.app."
          : "No hay cuentas libres. El responsable crea la suya en la app RidePerks Comercios o en rideperks.app."}
      </p>
    </div>
  );
}

/** Everything about a business, in one form with one save button. */
export function BusinessForm({
  business: b,
  accounts,
}: {
  business: Business;
  accounts: Promise<OwnerAccount[]>;
}) {
  const [state, action, pending] = useFormAction(saveBusiness);
  const kept = useKeptForm(action, state);
  return (
    <form {...kept} className="rp-form rp-admin-form">
      <input type="hidden" name="id" value={b.id} />
      <fieldset>
        <legend>General</legend>
        <Text name="name" label="Nombre del comercio" value={b.name} maxLength={120} />
        <CategorySelect value={b.category} />
        <LongText
          name="description"
          label="Descripción"
          value={b.description}
          maxLength={2000}
          placeholder="Qué vende o qué servicios ofrece."
        />
        <Text
          name="phone"
          label="Teléfono"
          type="tel"
          value={b.phone}
          optional
          maxLength={24}
          placeholder="6616-0666"
        />
      </fieldset>
      <fieldset>
        <legend>Dónde está</legend>
        <Text
          name="address"
          label="Dirección"
          value={b.address}
          optional
          maxLength={250}
          hint="Necesaria para activar el comercio. Si no tiene local, escribe “A domicilio” y deja el mapa vacío."
        />
        <LocationPicker latitude={b.latitude} longitude={b.longitude} />
        <BranchesEditor initial={readBranches(b.branches)} />
      </fieldset>
      <fieldset>
        <legend>Responsable</legend>
        <Suspense
          fallback={
            <div className="rp-field">
              {/* Saving before the list arrives keeps whoever runs it now. */}
              <input type="hidden" name="owner_user_id" value={b.owner_user_id || ""} />
              <Label htmlFor="owner_loading" optional>
                Cuenta del responsable
              </Label>
              <select id="owner_loading" disabled>
                <option>Cargando cuentas…</option>
              </select>
            </div>
          }
        >
          <OwnerPicker
            key={b.owner_user_id || ""}
            current={b.owner_user_id || ""}
            accounts={accounts}
          />
        </Suspense>
      </fieldset>
      <div className="rp-admin-savebar">
        <Feedback state={state} />
        <Button type="submit" size="lg" loading={pending}>
          Guardar cambios
        </Button>
      </div>
    </form>
  );
}

export function BenefitForm({
  businesses,
  benefit: b,
  defaults,
  lockedBusiness,
}: {
  businesses: Pick<Business, "id" | "name" | "category">[];
  benefit?: Benefit;
  /** Prefill for a new benefit (a copy of another, or its business). */
  defaults?: Partial<Benefit>;
  /** Arrived from a business's page: keep it, but let it be changed. */
  lockedBusiness?: string;
}) {
  const [state, action, pending] = useFormAction(saveBenefit);
  const kept = useKeptForm(action, state);
  const v = b || defaults || {};
  const firstBusiness = v.business_id || lockedBusiness || "";
  const [category, setCategory] = useState(
    v.category ||
      businesses.find((x) => x.id === firstBusiness)?.category ||
      "otros",
  );
  const touched = useRef(Boolean(v.category));
  return (
    <form {...kept} className="rp-form rp-admin-form">
      <input name="id" type="hidden" value={b?.id || ""} />
      <fieldset>
        <legend>El beneficio</legend>
        <div className="rp-field">
          <Label htmlFor="business_id">Comercio</Label>
          <select
            id="business_id"
            name="business_id"
            defaultValue={firstBusiness}
            required
            onChange={(e) => {
              // The benefit takes its business's category until it is
              // picked by hand.
              if (touched.current) return;
              const c = businesses.find((x) => x.id === e.target.value)?.category;
              if (c) setCategory(c);
            }}
          >
            <option value="" disabled>
              Elige el comercio
            </option>
            {businesses.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </div>
        <Text
          name="title"
          label="Nombre del beneficio"
          value={v.title}
          maxLength={140}
          placeholder="10% en llantas"
        />
        <Text
          name="discount_label"
          label="Descuento (corto)"
          value={v.discount_label}
          maxLength={100}
          placeholder="10%"
          hint="Lo que se lee grande en la tarjeta: 10%, $5, Gratis, 2x1."
        />
        <div className="rp-field">
          <Label htmlFor="category">Categoría</Label>
          <select
            id="category"
            name="category"
            value={category}
            onChange={(e) => {
              touched.current = true;
              setCategory(e.target.value);
            }}
          >
            {Object.entries(categories).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <LongText
          name="description"
          label="Descripción"
          value={v.description}
          maxLength={3000}
          placeholder="10% de descuento en llantas PCR (sedán y pasajeros) y LTR (SUV y 4x4)."
        />
        <LongText
          name="terms"
          label="Condiciones"
          value={v.terms}
          maxLength={3000}
          placeholder="Solo en sucursales de Ciudad de Panamá."
          hint="Se muestran al conductor y al personal del comercio al escanear."
        />
      </fieldset>
      <fieldset>
        <legend>Ahorro para el conductor</legend>
        <SavingsFields value={v} />
      </fieldset>
      <fieldset>
        <legend>Límites y fechas</legend>
        <Text
          name="monthly_limit"
          label="Máximo de usos al mes por conductor"
          type="number"
          inputMode="numeric"
          optional
          value={v.monthly_limit ?? ""}
        />
        <div className="rp-admin-two">
          <Text
            name="valid_from"
            label="Desde"
            type="date"
            optional
            value={v.valid_from || ""}
          />
          <Text
            name="valid_until"
            label="Hasta"
            type="date"
            optional
            value={v.valid_until || ""}
          />
        </div>
      </fieldset>
      <div className="rp-admin-savebar">
        <Feedback state={state} />
        <Button type="submit" size="lg" loading={pending} disabled={!businesses.length}>
          {b ? "Guardar cambios" : "Crear beneficio"}
        </Button>
      </div>
    </form>
  );
}

/** Small one-button form (Activar / Pausar, Restaurar…). */
function ActionButton({
  action,
  fields,
  label,
  pendingLabel = "Guardando…",
  variant = "secondary",
  size = "md",
  showFeedback = true,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  fields: Record<string, string>;
  label: string;
  pendingLabel?: string;
  variant?: "default" | "secondary";
  size?: "md" | "lg";
  showFeedback?: boolean;
}) {
  const [state, run, pending] = useFormAction(action);
  return (
    <form action={run} className="rp-admin-inline-form">
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <Button type="submit" variant={variant} size={size} loading={pending}>
        {pending ? pendingLabel : label}
      </Button>
      {showFeedback && <Feedback state={state} />}
    </form>
  );
}

export function BusinessActiveButton({
  id,
  active,
  ready,
}: {
  id: string;
  active: boolean;
  /** Has what it needs to go live (an address). */
  ready: boolean;
}) {
  return (
    <ActionButton
      action={setBusinessActive}
      fields={{ id, active: String(!active) }}
      label={active ? "Pausar comercio" : "Activar comercio"}
      variant={active || !ready ? "secondary" : "default"}
    />
  );
}

export function BenefitActiveButton({
  id,
  active,
}: {
  id: string;
  active: boolean;
}) {
  return (
    <ActionButton
      action={setBenefitActive}
      fields={{ id, active: String(!active) }}
      label={active ? "Pausar" : "Publicar"}
    />
  );
}

export function RestoreButton({
  id,
  kind,
}: {
  id: string;
  kind: "business" | "benefit";
}) {
  return (
    <ActionButton
      action={kind === "business" ? restoreBusiness : restoreBenefit}
      fields={{ id }}
      label="Restaurar"
      pendingLabel="Restaurando…"
    />
  );
}

/**
 * "Eliminar" with a confirmation that says what will happen: deleted for
 * real when nothing was ever used, archived with its history otherwise.
 */
export function RemoveButton({
  id,
  kind,
  name,
  uses,
  benefits = 0,
  back,
  compact,
}: {
  id: string;
  kind: "business" | "benefit";
  name: string;
  /** Redemptions on record (decides delete vs archive). */
  uses: number;
  /** A business: how many benefits go with it. */
  benefits?: number;
  /** A benefit removed from its business's page goes back there. */
  back?: "business";
  compact?: boolean;
}) {
  const [state, run, pending] = useFormAction(
    kind === "business" ? removeBusiness : removeBenefit,
  );
  const noun = kind === "business" ? "comercio" : "beneficio";
  const archived = uses > 0;
  const usesText = uses === 1 ? "1 uso registrado" : uses + " usos registrados";
  const what = archived
    ? kind === "business"
      ? `Tiene ${usesText}, así que se archiva en lugar de borrarse: desaparece del admin, de las apps y del catálogo, se desvincula el responsable y se quita el PIN. El ahorro de los conductores y las estadísticas se conservan, y puedes restaurarlo desde Archivados.`
      : `Tiene ${usesText}, así que se archiva en lugar de borrarse: los conductores ya no lo ven, pero su ahorro y las estadísticas se conservan. Puedes restaurarlo desde Archivados.`
    : kind === "business"
      ? `Nunca se usó, así que se borra por completo${benefits ? (benefits === 1 ? " junto con su beneficio" : ` junto con sus ${benefits} beneficios`) : ""}, su logo y sus fotos. No se puede deshacer.`
      : "Nunca se usó, así que se borra por completo. No se puede deshacer.";
  const container = useRef<HTMLElement | null>(null);
  return (
    <AlertDialog.Root>
      <span
        ref={(el) => {
          container.current = el?.closest(".rp-app") as HTMLElement | null;
        }}
        hidden
      />
      <AlertDialog.Trigger
        render={
          <Button
            type="button"
            variant={compact ? "ghost" : "secondary"}
            size="md"
            className="rp-admin-danger-button"
          />
        }
      >
        {archived ? "Archivar " + noun : "Eliminar " + noun}
      </AlertDialog.Trigger>
      <AlertDialog.Portal container={container}>
        <AlertDialog.Backdrop className="rp-admin-dialog-backdrop" />
        <AlertDialog.Popup className="rp-admin-dialog">
          <AlertDialog.Title className="rp-admin-dialog-title">
            {archived ? "¿Archivar «" + name + "»?" : "¿Eliminar «" + name + "»?"}
          </AlertDialog.Title>
          <AlertDialog.Description className="rp-admin-dialog-text">
            {what}
          </AlertDialog.Description>
          <form action={run} className="rp-admin-dialog-actions">
            <input type="hidden" name="id" value={id} />
            {back && <input type="hidden" name="back" value={back} />}
            <Feedback state={state} />
            <AlertDialog.Close render={<Button type="button" variant="secondary" size="lg" />}>
              Cancelar
            </AlertDialog.Close>
            <Button
              type="submit"
              variant="destructive"
              size="lg"
              loading={pending}
            >
              {archived ? "Sí, archivar" : "Sí, eliminar"}
            </Button>
          </form>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
