"use client";
import { useActionState, useEffect, useRef } from "react";
import { addExpense, deleteExpense } from "@/lib/platform/access-actions";
import { EXPENSE_CATEGORIES } from "@/lib/platform/business-stats";
import { Feedback } from "@/components/platform/Forms";
import { Button } from "@/components/ui/button";

// Hand-entered expenses for the CAC and the month's result (issue #56).
export function AddExpense({ today }: { today: string }) {
  const [state, action, pending] = useActionState(addExpense, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.success) form.current?.reset();
  }, [state]);
  return (
    <details className="rp-expense-add">
      <summary className="rp-text-link">Registrar un gasto →</summary>
      <form ref={form} action={action} className="rp-form mt-3">
        <div className="rp-field">
          <label htmlFor="expense-date">Fecha</label>
          <input
            id="expense-date"
            name="spent_on"
            type="date"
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
          Solo cuenta como marketing lo que gastas en conseguir conductores
          (anuncios, volantes, promociones): eso es lo que usa el CAC.
        </p>
        <Feedback state={state} />
        <Button type="submit" variant="secondary" size="md" disabled={pending}>
          {pending ? "Guardando…" : "Guardar gasto"}
        </Button>
      </form>
    </details>
  );
}

export function DeleteExpense({ id, label }: { id: string; label: string }) {
  const [state, action, pending] = useActionState(deleteExpense, {});
  return (
    <form
      action={action}
      className="rp-expense-delete"
      onSubmit={(e) => {
        if (!window.confirm("¿Borrar el gasto «" + label + "»?"))
          e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        variant="outline"
        size="sm"
        disabled={pending}
        aria-label={"Borrar el gasto " + label}
      >
        {pending ? "Borrando…" : "Borrar"}
      </Button>
      {state.error && (
        <p className="rp-error" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}
