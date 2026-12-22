"use client";
import { useState } from "react";
import {
  SAVINGS_KINDS,
  SAVINGS_KIND_LABELS,
  savingsColumns,
  savingsProblem,
  type SavingsKind,
} from "@/lib/platform/savings";
import { readAmount } from "@/lib/platform/money-input";

// "¿Cómo ahorra el conductor?" in the admin's and the merchant's benefit
// forms (exact savings, December 18, 2026): the kind, then only the fields
// that kind needs, and a live line with the saving drivers will see. The
// field names match lib/platform/savings.ts (savingsFields). Every price is
// the real one the business gives (a percentage too, December 19, 2026).

type Values = {
  savings_kind?: string | null;
  savings_amount?: number | string | null;
  regular_price?: number | string | null;
  special_price?: number | string | null;
  savings_percent?: number | string | null;
  savings_cap?: number | string | null;
};

const text = (v: number | string | null | undefined) =>
  v === null || v === undefined ? "" : String(v);

function Money({
  name,
  label,
  value,
  onChange,
  hint,
  optional,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  optional?: boolean;
}) {
  return (
    <div className="rp-field">
      <label htmlFor={"sv-" + name}>
        {label}
        {optional ? <span className="rp-muted"> (opcional)</span> : null}
      </label>
      <input
        id={"sv-" + name}
        name={name}
        // Not type="number": there "1,250" became 1.25 or nothing at all,
        // depending on the browser's language.
        type="text"
        inputMode="decimal"
        autoComplete="off"
        maxLength={12}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={!optional}
        aria-describedby={hint ? "sv-" + name + "-hint" : undefined}
      />
      {hint && (
        <p className="rp-muted" id={"sv-" + name + "-hint"}>
          {hint}
        </p>
      )}
    </div>
  );
}

export function SavingsFields({ value = {} }: { value?: Values }) {
  const [kind, setKind] = useState<SavingsKind | "">(
    (SAVINGS_KINDS as readonly string[]).includes(text(value.savings_kind))
      ? (value.savings_kind as SavingsKind)
      : // Before exact savings, a fixed saving meant a dollar discount.
        value.savings_amount
        ? "amount"
        : "",
  );
  const [v, setV] = useState({
    savings_amount: text(value.savings_amount),
    regular_price: text(value.regular_price),
    special_price: text(value.special_price),
    savings_percent: text(value.savings_percent),
    savings_cap: text(value.savings_cap),
  });
  const set = (key: keyof typeof v) => (next: string) => setV((s) => ({ ...s, [key]: next }));
  const num = (s: string): number | "" => (s.trim() === "" ? "" : (readAmount(s) ?? NaN));
  const input = kind
    ? {
        savings_kind: kind,
        savings_amount: num(v.savings_amount),
        regular_price: num(v.regular_price),
        special_price: num(v.special_price),
        savings_percent: num(v.savings_percent),
        savings_cap: num(v.savings_cap),
      }
    : null;
  const problem = input ? savingsProblem(input) : null;
  const columns = input && !problem ? savingsColumns(input) : null;
  const summary = !columns
    ? null
    : "Cada uso suma $" + (columns.savings_amount ?? 0).toFixed(2) + " al ahorro del conductor.";

  return (
    <div className="rp-savings-fields">
      <div className="rp-field">
        <label htmlFor="sv-kind">¿Cómo ahorra el conductor?</label>
        <select
          id="sv-kind"
          name="savings_kind"
          value={kind}
          required
          onChange={(e) => setKind(e.target.value as SavingsKind)}
        >
          <option value="" disabled>
            Elige una opción
          </option>
          {SAVINGS_KINDS.map((k) => (
            <option key={k} value={k}>
              {SAVINGS_KIND_LABELS[k]}
            </option>
          ))}
        </select>
      </div>
      {kind === "amount" && (
        <>
          <Money
            name="savings_amount"
            label="Descuento por uso"
            value={v.savings_amount}
            onChange={set("savings_amount")}
            hint="Lo que el conductor deja de pagar cada vez, por ejemplo 5."
          />
          <Money
            name="regular_price"
            label="Precio regular"
            optional
            value={v.regular_price}
            onChange={set("regular_price")}
          />
        </>
      )}
      {kind === "free" && (
        <Money
          name="regular_price"
          label="¿Cuánto costaría sin el beneficio?"
          value={v.regular_price}
          onChange={set("regular_price")}
          hint="El precio regular de lo que se regala (por ejemplo, el revisado de llantas). Es el ahorro del conductor."
        />
      )}
      {kind === "price" && (
        <>
          <Money
            name="regular_price"
            label="Precio regular"
            value={v.regular_price}
            onChange={set("regular_price")}
          />
          <Money
            name="special_price"
            label="Precio con RidePerks"
            value={v.special_price}
            onChange={set("special_price")}
          />
        </>
      )}
      {kind === "percent" && (
        <>
          <Money
            name="regular_price"
            label="Precio regular"
            value={v.regular_price}
            onChange={set("regular_price")}
            hint="El precio real sin descuento que nos da el comercio, por ejemplo lo que cuesta la alineación."
          />
          <Money
            name="savings_percent"
            label="Porcentaje de descuento"
            value={v.savings_percent}
            onChange={set("savings_percent")}
            hint="Por ejemplo, 10 para un 10%."
          />
          <Money
            name="savings_cap"
            label="Tope de ahorro por uso"
            optional
            value={v.savings_cap}
            onChange={set("savings_cap")}
            hint="Si el descuento tiene un máximo, por ejemplo hasta $5."
          />
        </>
      )}
      {kind && (problem && Object.values(v).some((x) => x.trim()) ? (
        <p className="rp-muted">{problem}</p>
      ) : summary ? (
        <p className="rp-success" role="status">
          {summary}
        </p>
      ) : null)}
    </div>
  );
}
