"use client";
import { addExpense, deleteExpense } from "@/lib/platform/access-actions";
import { DateInput } from "@/components/platform/DateInput";
import { EXPENSE_CATEGORIES } from "@/lib/platform/business-stats";
import { Said } from "@/components/platform/admin/status";
import { Button } from "@/components/ui/button";
import { useKeptForm } from "@/lib/use-kept-form";
import { useFormAction } from "@/lib/use-form-action";
import { ConfirmButton } from "./Dialogs";

// Hand-entered expenses for the CAC and the month's result (issue #56).
export function AddExpense({ today }: { today: string }) {
  const [state, action, pending] = useFormAction(addExpense);
  const kept = useKeptForm(action, state, true);
  return (
    <details className="rp-admin-help">
      <summary>Registrar un gasto</summary>
      <form {...kept} className="rp-form mt-3">
        <div className="rp-field">
          <label htmlFor="expense-date">Fecha</label>
          <DateInput
            id="expense-date"
            name="spent_on"
            min="2026-01-01"
            max={today}
            defaultValue={today}
            required
          />
        </div>
        <div className="rp-field">
          <label htmlFor="expense-amount">Monto en dólares</label>
          <input
            id="expense-amount"
            name="amount"
            inputMode="decimal"
            placeholder="25.00"
            maxLength={14}
            required
          />
        </div>
        <div className="rp-field">
          <label htmlFor="expense-category">Categoría</label>
          <select id="expense-category" name="category" defaultValue="marketing">
            {Object.entries(EXPENSE_CATEGORIES).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div className="rp-field">
          <label htmlFor="expense-description">Descripción</label>
          <input
            id="expense-description"
            name="description"
            placeholder="Anuncios en Instagram"
            minLength={2}
            maxLength={200}
            required
          />
        </div>
        <p className="rp-muted">
          Marketing es solo lo que gastas en conseguir conductores: con eso se
          calcula el CAC.
        </p>
        <Said state={state} />
        <Button type="submit" variant="secondary" size="md" disabled={pending}>
          {pending ? "Guardando…" : "Guardar gasto"}
        </Button>
      </form>
    </details>
  );
}

export function DeleteExpense({ id, label }: { id: string; label: string }) {
  return (
    <ConfirmButton
      action={deleteExpense}
      fields={{ id }}
      label="Eliminar"
      title={"¿Eliminar el gasto «" + label + "»?"}
      text="Deja de contar en el resultado y en el CAC de su mes."
    />
  );
}
