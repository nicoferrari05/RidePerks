// The app's copy of the exact-savings rules in lib/platform/savings.ts (the
// web's; the app can't import it). tests/savings.test.mjs checks that both
// give the same results, so change them together. Every price is the real
// one the business gives RidePerks (December 19, 2026).

export const SAVINGS_KINDS = ["amount", "free", "price", "percent"] as const;
export type SavingsKind = (typeof SAVINGS_KINDS)[number];

export const SAVINGS_KIND_LABELS: Record<SavingsKind, string> = {
  amount: "Descuento fijo en dólares",
  free: "Algo gratis",
  price: "Precio especial",
  percent: "Porcentaje de descuento",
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
      if (!regular || regular <= 0) return "Escribe el precio regular, sin el descuento.";
      return cap === null || cap > 0 ? null : "El tope debe ser mayor que cero, o déjalo vacío.";
  }
}

/** A percentage's saving on the real price, at most the cap. */
export function percentSaving(regular: number | null, percent: number | null, cap: number | null) {
  if (regular === null || percent === null || !(percent > 0 && percent < 100)) return null;
  // In whole cents and hundredths of a percent, so it rounds exactly like
  // Postgres's round(numeric, 2) (half away from zero) on every amount.
  const saved = Math.round((Math.round(regular * 100) * Math.round(percent * 100)) / 10000) / 100;
  return cap !== null && saved > cap ? cap : saved;
}

/**
 * An amount as people type it: "25.50", "25,50", "$1,250.50", "1.250,50" or
 * "1,250". Null when it isn't an amount. Copy of readAmount in
 * lib/platform/money-input.ts: "1,250" was sent as $1.25 until December 22,
 * 2026.
 */
export function readAmount(raw: string): number | null {
  const text = raw.replace(/[$\s]/g, "");
  if (!/^\d[\d.,]*$/.test(text)) return null;
  const last = Math.max(text.lastIndexOf("."), text.lastIndexOf(","));
  const cents = last < 0 ? "" : text.slice(last + 1);
  // Two digits or fewer after the last mark are cents; three are thousands.
  const decimal = last >= 0 && cents.length <= 2;
  const whole = decimal ? text.slice(0, last) : text;
  if (/[.,]/.test(whole) && !/^\d{1,3}([.,]\d{3})+$/.test(whole)) return null;
  const value = Number(whole.replace(/[.,]/g, "") + "." + (decimal ? cents || "0" : "0"));
  return Number.isFinite(value) ? value : null;
}
