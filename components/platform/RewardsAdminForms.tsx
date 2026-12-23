"use client";
import { useState } from "react";
import { DateInput } from "@/components/platform/DateInput";
import { Button } from "@/components/ui/button";
import { saveChallenge } from "@/lib/platform/admin-rewards-actions";
import { categories } from "@/lib/platform/types";
import { Said } from "@/components/platform/admin/status";
import { useKeptForm } from "@/lib/use-kept-form";
import { useFormAction } from "@/lib/use-form-action";

// Admin → Recompensas: create a challenge.
const KINDS = {
  uses: "Usar beneficios (cantidad de usos)",
  businesses: "Visitar comercios distintos",
  category: "Usar beneficios de una categoría",
  referrals: "Invitar conductores que paguen",
} as const;

export function ChallengeForm({ today }: { today: string }) {
  const [state, action, pending] = useFormAction(saveChallenge);
  const [kind, setKind] = useState<keyof typeof KINDS>("uses");
  const kept = useKeptForm(action, state, () => setKind("uses"));
  return (
    <form key={state.success} {...kept} className="rp-form">
      <div className="rp-field">
        <label htmlFor="title">Título</label>
        <input
          id="title"
          name="title"
          required
          minLength={3}
          maxLength={80}
          placeholder="Usa 3 beneficios esta semana"
        />
      </div>
      <div className="rp-field">
        <label htmlFor="description">Descripción (opcional)</label>
        <textarea id="description" name="description" maxLength={300} />
      </div>
      <div className="rp-field">
        <label htmlFor="kind">Qué cuenta</label>
        <select
          id="kind"
          name="kind"
          value={kind}
          onChange={(e) => setKind(e.target.value as keyof typeof KINDS)}
        >
          {Object.entries(KINDS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>
      {kind === "category" ? (
        <div className="rp-field">
          <label htmlFor="category">Categoría</label>
          <select id="category" name="category" defaultValue="comida">
            {Object.entries(categories).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <input type="hidden" name="category" value="" />
      )}
      <div className="rp-field">
        <label htmlFor="target">Meta</label>
        <input id="target" name="target" type="number" min={1} max={100} defaultValue={3} required />
      </div>
      <div className="rp-field">
        <label htmlFor="points">Puntos que da</label>
        <input id="points" name="points" type="number" min={10} max={5000} step={10} defaultValue={100} required />
      </div>
      <div className="rp-field">
        <label htmlFor="starts_on">Desde</label>
        <DateInput id="starts_on" name="starts_on" defaultValue={today} required />
      </div>
      <div className="rp-field">
        <label htmlFor="ends_on">Hasta (incluido)</label>
        <DateInput id="ends_on" name="ends_on" required />
      </div>
      <p className="rp-muted">
        Cuenta lo que el conductor hace entre esas fechas (hora de Panamá). Al
        cumplir la meta recibe los puntos una sola vez y un aviso.
      </p>
      <Said state={state} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Creando…" : "Crear reto"}
      </Button>
    </form>
  );
}
