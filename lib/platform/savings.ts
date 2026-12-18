import { z } from "zod";

// How a benefit's saving is worked out (December 18, 2026, the user's
// request: Actividad must be exact). The database does the same sums in
// supabase/migrations/202612180001_exact_savings.sql (rp_benefit_savings,
// rp_percent_savings); tests/savings.test.mjs checks both agree.
//
//   amount   a fixed discount ($5 off)          saving = the amount
//   free     something free (a tyre check)      saving = its regular price
//   price    a special price ($25 instead of 35) saving = regular - special
//   percent  a percentage (10% off fuel)        saving = paid × p / (100 - p),
//            never more than the cap. "Paid" is what the driver paid with the
//            discount: the counter's noted amount if there is one, else the
//            amount the driver writes after the use. Until one exists the
//            use has no saving: never a guess.

export const SAVINGS_KINDS = ["amount", "free", "price", "percent"] as const;
export type SavingsKind = (typeof SAVINGS_KINDS)[number];

export const SAVINGS_KIND_LABELS: Record<SavingsKind, string> = {
  amount: "Descuento fijo en dólares",
  free: "Algo gratis",
  price: "Precio especial",
  percent: "Porcentaje de descuento",
};

/** Biggest purchase a driver or counter can note (matches the database). */
export const MAX_PAID = 100000;

const money = (message: string) =>
  z
    .union([z.literal(""), z.coerce.number().min(0).max(999999)], { error: message })
    .default("");

/** The form fields every benefit form sends (admin, merchant web, app). */
export const savingsFields = {
  savings_kind: z.enum(SAVINGS_KINDS, { error: "Elige cómo se calcula el ahorro." }),
  savings_amount: money("El descuento debe ser un monto en dólares."),
  regular_price: money("El precio regular debe ser un monto en dólares."),
  special_price: money("El precio especial debe ser un monto en dólares."),
  savings_percent: z
    .union([z.literal(""), z.coerce.number().min(0).max(100)], {
      error: "El porcentaje debe ser un número de 1 a 99.",
    })
    .default(""),
  savings_cap: money("El tope debe ser un monto en dólares."),
};

type Num = number | "" | null | undefined;
export type SavingsInput = {
  savings_kind: SavingsKind;
  savings_amount?: Num;
  regular_price?: Num;
  special_price?: Num;
  savings_percent?: Num;
  savings_cap?: Num;
};

const n = (v: Num) => (v === "" || v === null || v === undefined ? null : Number(v));
/** Dollars rounded to the cent, without floating-point drift. */
export const cents = (v: number) => Math.round(v * 100) / 100;

/** What's wrong with these fields, in the form's words, or null. */
export function savingsProblem(v: SavingsInput): string | null {
  const amount = n(v.savings_amount),
    regular = n(v.regular_price),
    special = n(v.special_price),
    percent = n(v.savings_percent),
    cap = n(v.savings_cap);
  switch (v.savings_kind) {
    case "amount":
      return amount && amount > 0 ? null : "Escribe cuánto se descuenta, en dólares.";
    case "free":
      return regular && regular > 0
        ? null
        : "Escribe cuánto costaría lo que se regala sin el beneficio (precio regular).";
    case "price":
      if (!regular || regular <= 0) return "Escribe el precio regular.";
      if (special === null) return "Escribe el precio con el beneficio.";
      return special < regular ? null : "El precio con el beneficio debe ser menor que el regular.";
    case "percent":
      if (!percent || percent <= 0 || percent >= 100) return "Escribe el porcentaje de descuento (de 1 a 99).";
      return cap === null || cap > 0 ? null : "El tope debe ser mayor que cero, o déjalo vacío.";
  }
}

/** The columns a benefit stores; savings_amount is the per-use saving
 * (null for a percentage, which depends on each purchase). */
export type SavingsColumns = {
  savings_kind: SavingsKind;
  savings_amount: number | null;
  regular_price: number | null;
  special_price: number | null;
  savings_percent: number | null;
  savings_cap: number | null;
};
export function savingsColumns(v: SavingsInput): SavingsColumns {
  const regular = n(v.regular_price),
    special = n(v.special_price);
  switch (v.savings_kind) {
    case "amount":
      return {
        savings_kind: "amount" as const,
        savings_amount: cents(n(v.savings_amount) ?? 0),
        regular_price: regular,
        special_price: null,
        savings_percent: null,
        savings_cap: null,
      };
    case "free":
      return {
        savings_kind: "free" as const,
        savings_amount: cents(regular ?? 0),
        regular_price: regular,
        special_price: null,
        savings_percent: null,
        savings_cap: null,
      };
    case "price":
      return {
        savings_kind: "price" as const,
        savings_amount: cents((regular ?? 0) - (special ?? 0)),
        regular_price: regular,
        special_price: special,
        savings_percent: null,
        savings_cap: null,
      };
    case "percent":
      return {
        savings_kind: "percent" as const,
        savings_amount: null,
        regular_price: null,
        special_price: null,
        savings_percent: n(v.savings_percent),
        savings_cap: n(v.savings_cap),
      };
  }
}

/** A percentage's saving from what the driver paid with the discount. */
export function percentSavings(paid: number | null, percent: number | null, cap: number | null) {
  if (paid === null || percent === null || !(percent > 0 && percent < 100)) return null;
  // In whole cents and hundredths of a percent, so it rounds exactly like
  // Postgres's round(numeric, 2) (half away from zero) on every amount.
  const paidCents = Math.round(paid * 100);
  const p = Math.round(percent * 100);
  const saved = Math.round((paidCents * p) / (10000 - p)) / 100;
  return cap !== null && saved > cap ? cap : saved;
}

const usd = (v: number) => "$" + v.toFixed(2);

/** The saving in a few words, for the admin's review of a proposal. */
export function savingsSummary(v: {
  savings_kind?: string | null;
  savings_amount?: number | string | null;
  regular_price?: number | string | null;
  special_price?: number | string | null;
  savings_percent?: number | string | null;
  savings_cap?: number | string | null;
}) {
  const x = (k: unknown) => (k === null || k === undefined || k === "" ? null : Number(k));
  const amount = x(v.savings_amount),
    regular = x(v.regular_price),
    special = x(v.special_price),
    percent = x(v.savings_percent),
    cap = x(v.savings_cap);
  switch (v.savings_kind) {
    case "amount":
      return amount === null ? "sin monto" : usd(amount) + " de descuento por uso";
    case "free":
      return regular === null ? "gratis, sin precio regular" : "gratis, valor regular " + usd(regular);
    case "price":
      return regular === null || special === null
        ? "precio especial incompleto"
        : usd(special) + " en vez de " + usd(regular) + " (ahorra " + usd(regular - special) + ")";
    case "percent":
      return percent === null
        ? "porcentaje sin valor"
        : percent + "% de lo pagado" + (cap === null ? "" : ", hasta " + usd(cap));
    default:
      return amount === null ? "sin definir" : usd(amount) + " por uso";
  }
}

/** One line for the driver about what the benefit is worth, or null. */
export function savingsLine(b: {
  savings_kind?: string | null;
  regular_price?: number | string | null;
  special_price?: number | string | null;
  savings_cap?: number | string | null;
}) {
  const regular = b.regular_price === null || b.regular_price === undefined ? null : Number(b.regular_price);
  const special = b.special_price === null || b.special_price === undefined ? null : Number(b.special_price);
  const cap = b.savings_cap === null || b.savings_cap === undefined ? null : Number(b.savings_cap);
  if (b.savings_kind === "free" && regular) return "Valor regular " + usd(regular) + ". Para ti, gratis.";
  if (b.savings_kind === "price" && regular && special !== null)
    return "Precio regular " + usd(regular) + ". Para ti, " + usd(special) + ".";
  if (b.savings_kind === "percent" && cap) return "Ahorras hasta " + usd(cap) + " por uso.";
  return null;
}
