// Business stats in /admin/metrics (issue #56), from rp_admin_business_stats
// and the hand-entered expenses. Decided December 5, 2026: revenue counts
// without ITBMS (membership prices include the 7%), and the CAC uses only
// the marketing expenses.
import { z } from "zod";

export const ITBMS_RATE = 0.07;

export const EXPENSE_CATEGORIES = {
  marketing: "Marketing",
  infraestructura: "Infraestructura",
  legal: "Legal",
  diseno: "Diseño",
  otros: "Otros",
} as const;
export type ExpenseCategory = keyof typeof EXPENSE_CATEGORIES;

export type StatsMonth = {
  month: string; // "2026-12"
  revenue_cents: number;
  payments: number;
  expenses_cents: number;
  marketing_cents: number;
  new_paying: number;
  uses: number;
  savings: number;
  sales: number;
  sales_uses: number;
  due_monthly: number;
  renewed_monthly: number;
  due_annual: number;
  renewed_annual: number;
};
export type BusinessStats = {
  months: StatsMonth[]; // newest first
  savings_total: number;
  savers: number;
  sales_total: number;
  sales_uses_total: number;
  uses_total: number;
};
export type Expense = {
  id: string;
  spent_on: string;
  amount_cents: number;
  category: ExpenseCategory;
  description: string;
};

/** Cents collected, without the ITBMS included in the price. */
export function withoutItbms(cents: number) {
  return Math.round(cents / (1 + ITBMS_RATE));
}

/** Today's date in Panama (UTC-5, no daylight saving), "YYYY-MM-DD". */
export function panamaToday(now = new Date()) {
  return new Date(now.getTime() - 5 * 3600000).toISOString().slice(0, 10);
}

/** Share renewed, 0–100, or null when no period was due. */
export function renewalRate(due: number, renewed: number) {
  return due > 0 ? Math.round((renewed / due) * 100) : null;
}

export type MonthSummary = {
  month: string;
  netRevenueCents: number;
  expensesCents: number;
  resultCents: number;
  cacCents: number | null;
  newPaying: number;
  renewal: number | null;
  savings: number;
  sales: number;
  salesUses: number;
  uses: number;
};

export function summarizeMonth(m: StatsMonth): MonthSummary {
  const n = (v: unknown) => Number(v) || 0;
  const net = withoutItbms(n(m.revenue_cents));
  const expenses = n(m.expenses_cents);
  const newPaying = n(m.new_paying);
  return {
    month: m.month,
    netRevenueCents: net,
    expensesCents: expenses,
    resultCents: net - expenses,
    // CAC: marketing spend per driver who paid for the first time.
    cacCents: newPaying > 0 ? Math.round(n(m.marketing_cents) / newPaying) : null,
    newPaying,
    renewal: renewalRate(
      n(m.due_monthly) + n(m.due_annual),
      n(m.renewed_monthly) + n(m.renewed_annual),
    ),
    savings: n(m.savings),
    sales: n(m.sales),
    salesUses: n(m.sales_uses),
    uses: n(m.uses),
  };
}

/** Renewal over the given months, overall and per plan. */
export function renewalOver(months: StatsMonth[]) {
  const sum = (key: keyof StatsMonth) =>
    months.reduce((t, m) => t + (Number(m[key]) || 0), 0);
  return {
    all: renewalRate(
      sum("due_monthly") + sum("due_annual"),
      sum("renewed_monthly") + sum("renewed_annual"),
    ),
    monthly: renewalRate(sum("due_monthly"), sum("renewed_monthly")),
    annual: renewalRate(sum("due_annual"), sum("renewed_annual")),
    due: sum("due_monthly") + sum("due_annual"),
  };
}

/** "12.50", "12,50", "$1,200" → cents; null when it isn't an amount. */
export function amountToCents(value: string) {
  const clean = value.trim().replace(/^\$/, "").replace(/\s/g, "");
  // A comma followed by exactly two digits at the end is a decimal comma.
  const normal = /,\d{2}$/.test(clean) && !clean.includes(".")
    ? clean.replace(",", ".")
    : clean.replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(normal)) return null;
  return Math.round(Number(normal) * 100);
}

const isoDate = /^\d{4}-\d{2}-\d{2}$/;
/** The regex lets 2026-02-31 through: a real date reads back the same. */
function realDate(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, day));
  return (
    date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === day
  );
}
export const expenseSchema = z.object({
  spent_on: z
    .string()
    .regex(isoDate, "Elige la fecha del gasto.")
    .refine(realDate, "Esa fecha no existe.")
    .refine((d) => d >= "2026-01-01", "La fecha debe ser de 2026 en adelante."),
  amount: z
    .string()
    .transform((v, ctx) => {
      const cents = amountToCents(v);
      if (cents === null || cents <= 0 || cents > 100000000) {
        ctx.addIssue({ code: "custom", message: "Escribe el monto, por ejemplo 25.00." });
        return z.NEVER;
      }
      return cents;
    }),
  category: z.enum(
    Object.keys(EXPENSE_CATEGORIES) as [ExpenseCategory, ...ExpenseCategory[]],
    "Elige una categoría.",
  ),
  description: z
    .string()
    .trim()
    .min(2, "Describe el gasto en pocas palabras.")
    .max(200, "La descripción es muy larga (máximo 200 caracteres)."),
});
