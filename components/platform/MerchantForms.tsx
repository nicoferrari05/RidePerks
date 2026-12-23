"use client";
import { useState } from "react";
import { BusinessField } from "@/components/platform/business/current";
import { DateInput } from "@/components/platform/DateInput";
import {
  saveMerchantInfo,
  saveMerchantBenefit,
  requestBenefitChange,
  cancelBenefitRequest,
} from "@/lib/platform/business-actions";
import { categories, type Business } from "@/lib/platform/types";
import { placeName, readBranches } from "@/lib/platform/map-area";
import { Feedback } from "./Forms";
import { Button } from "@/components/ui/button";
import { SavingsFields } from "./SavingsFields";
import { COMPLIANCE_CHECKBOX, COMPLIANCE_PATH } from "@/lib/platform/compliance";
import { useKeptForm } from "@/lib/use-kept-form";
import { useFormAction } from "@/lib/use-form-action";
type Payload = {
  title?: string;
  description?: string;
  discount_label?: string;
  terms?: string;
  category?: string;
  savings_kind?: string | null;
  savings_amount?: number | null;
  regular_price?: number | null;
  special_price?: number | null;
  savings_percent?: number | null;
  savings_cap?: number | null;
  monthly_limit?: number | null;
  valid_from?: string | null;
  valid_until?: string | null;
};
export function MerchantInfo({
  business: b,
  pendingChange = false,
}: {
  business: Business;
  pendingChange?: boolean;
}) {
  const [state, action, pending] = useFormAction(saveMerchantInfo);
  const kept = useKeptForm(action, state);
  const branches = readBranches(b.branches);
  return (
    <form {...kept} className="rp-form">
      <BusinessField />
      <p className="rp-muted">
        Descripción y teléfono se actualizan al instante. Los cambios de nombre,
        dirección o categoría los revisa RidePerks antes de publicarlos.
      </p>
      {pendingChange && (
        <p className="rp-badge">Tienes un cambio pendiente de aprobación</p>
      )}
      <label className="rp-field">
        Nombre
        <input
          name="name"
          required
          minLength={2}
          maxLength={120}
          defaultValue={b.name}
        />
      </label>
      <label className="rp-field">
        Descripción
        <textarea
          name="description"
          maxLength={2000}
          defaultValue={b.description}
        />
      </label>
      <label className="rp-field">
        Dirección
        <input
          name="address"
          required
          minLength={3}
          maxLength={250}
          defaultValue={b.address}
        />
      </label>
      {branches.length > 0 && (
        <div className="rp-field">
          <span>Sucursales</span>
          <ul className="rp-branch-list">
            {branches.map((r, i) => (
              <li key={i}>
                <strong>{placeName({ label: r.label, main: false })}</strong>
                <span className="rp-muted">{r.address}</span>
              </li>
            ))}
          </ul>
          <p className="rp-muted">
            Para agregar o cambiar sucursales, escríbenos desde Ayuda.
          </p>
        </div>
      )}
      <label className="rp-field">
        Teléfono
        <input
          name="phone"
          type="tel"
          maxLength={24}
          defaultValue={b.phone || ""}
        />
      </label>
      <label className="rp-field">
        Categoría
        <select name="category" defaultValue={b.category}>
          {Object.entries(categories).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <Feedback state={state} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Guardando…" : "Guardar información"}
      </Button>
    </form>
  );
}
export function MerchantBenefitForm({
  payload = {},
  benefitId = "",
  revisionId = "",
}: {
  payload?: Payload;
  benefitId?: string;
  revisionId?: string;
}) {
  const [state, action, pending] = useFormAction(saveMerchantBenefit);
  const kept = useKeptForm(action, state);
  const [accepted, setAccepted] = useState(false);
  return (
    <form {...kept} className="rp-form">
      <BusinessField />
      <input type="hidden" name="benefit_id" value={benefitId} />
      <input
        type="hidden"
        name="revision_id"
        value={state.revisionId || revisionId}
      />
      <label className="rp-field">
        Nombre del beneficio
        <input
          name="title"
          required
          minLength={2}
          maxLength={140}
          defaultValue={payload.title}
        />
      </label>
      <label className="rp-field">
        Descuento o beneficio ofrecido
        <input
          name="discount_label"
          required
          minLength={2}
          maxLength={100}
          defaultValue={payload.discount_label}
        />
      </label>
      <label className="rp-field">
        Descripción
        <textarea
          name="description"
          required
          minLength={5}
          maxLength={3000}
          defaultValue={payload.description}
        />
      </label>
      <label className="rp-field">
        Categoría
        <select name="category" defaultValue={payload.category || "otros"}>
          {Object.entries(categories).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <label className="rp-field">
        Términos, condiciones y restricciones
        <textarea
          name="terms"
          required
          minLength={5}
          maxLength={3000}
          defaultValue={payload.terms}
        />
      </label>
      <SavingsFields value={payload} />
      <label className="rp-field">
        Máximo de usos por conductor al mes (opcional)
        <input
          name="monthly_limit"
          type="number"
          min="1"
          max="1000"
          step="1"
          defaultValue={payload.monthly_limit ?? ""}
        />
      </label>
      <label className="rp-field">
        Disponible desde
        <DateInput
          name="valid_from"
          defaultValue={payload.valid_from || ""}
        />
      </label>
      <label className="rp-field">
        Disponible hasta
        <DateInput
          name="valid_until"
          defaultValue={payload.valid_until || ""}
        />
      </label>
      {benefitId && (
        <p className="rp-muted">
          El nombre y la descripción se publican al instante. Si cambias el
          descuento, el ahorro, las condiciones, la categoría, el límite o las
          fechas, marca la casilla: esos cambios los aprueba RidePerks.
        </p>
      )}
      <label className="rp-check">
        <input
          type="checkbox"
          name="compliance"
          value="accepted"
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
        />
        <span>
          {COMPLIANCE_CHECKBOX}{" "}
          <a href={COMPLIANCE_PATH} target="_blank" rel="noreferrer">
            Leer las normas
          </a>
        </span>
      </label>
      <Feedback state={state} />
      <div className="rp-actions">
        <Button
          type="submit"
          variant="secondary"
          size="md"
          name="submit"
          value="draft"

          disabled={pending || state.submitted}
        >
          Guardar borrador
        </Button>
        <Button
          type="submit"
          size="lg"
          name="submit"
          value="review"

          disabled={pending || state.submitted || (!benefitId && !accepted)}
        >
          {benefitId ? "Guardar cambios" : "Enviar a aprobación"}
        </Button>
      </div>
    </form>
  );
}
/** Pausar, reactivar o eliminar: each one is a request RidePerks approves
 * (cláusula CUARTA); the benefit stays as published until then. */
export function MerchantBenefitActions({
  id,
  active,
}: {
  id: string;
  active: boolean;
}) {
  const [state, action, pending] = useFormAction(requestBenefitChange);
  return (
    <div className="rp-stack tight">
      <form action={action} className="rp-actions">
        <BusinessField />
        <input type="hidden" name="id" value={id} />
        <Button
          type="submit"
          variant="secondary"
          size="md"
          name="action"
          value={active ? "pause" : "resume"}
          disabled={pending || Boolean(state.success)}
        >
          {active ? "Pedir pausa" : "Pedir reactivación"}
        </Button>
      </form>
      <details>
        <summary>Eliminar beneficio</summary>
        <form action={action} className="rp-form">
          <BusinessField />
          <input type="hidden" name="id" value={id} />
          <p className="rp-muted">
            RidePerks revisa la solicitud. Hasta que la apruebe, el beneficio
            sigue publicado y debes aplicarlo.
          </p>
          <Button
            type="submit"
            variant="destructive"
            size="md"
            name="action"
            value="remove"
            disabled={pending || Boolean(state.success)}
          >
            Pedir eliminación
          </Button>
        </form>
      </details>
      <Feedback state={state} />
    </div>
  );
}

export function CancelBenefitRequest({ id }: { id: string }) {
  const [state, action, pending] = useFormAction(cancelBenefitRequest);
  return (
    <form action={action}>
      <BusinessField />
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        variant="secondary"
        size="md"
        disabled={pending || Boolean(state.success)}
      >
        Cancelar solicitud
      </Button>
      <Feedback state={state} />
    </form>
  );
}
