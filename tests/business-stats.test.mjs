import { test } from "node:test";
import assert from "node:assert/strict";
import {
  amountToCents,
  expenseSchema,
  panamaToday,
  renewalOver,
  renewalRate,
  summarizeMonth,
  withoutItbms,
} from "../lib/platform/business-stats.ts";

const month = (over = {}) => ({
  month: "2026-12",
  revenue_cents: 0,
  payments: 0,
  expenses_cents: 0,
  marketing_cents: 0,
  new_paying: 0,
  uses: 0,
  savings: 0,
  sales: 0,
  sales_uses: 0,
  due_monthly: 0,
  renewed_monthly: 0,
  due_annual: 0,
  renewed_annual: 0,
  ...over,
});

test("revenue drops the 7% ITBMS included in the price", () => {
  assert.equal(withoutItbms(1500), 1402);
  assert.equal(withoutItbms(15000), 14019);
  assert.equal(withoutItbms(0), 0);
});

test("a month's result is revenue without ITBMS minus every expense", () => {
  const s = summarizeMonth(
    month({ revenue_cents: 10700, expenses_cents: 4000, marketing_cents: 3000, new_paying: 4 }),
  );
  assert.equal(s.netRevenueCents, 10000);
  assert.equal(s.resultCents, 6000);
  // The CAC uses only marketing: $30 for 4 new paying drivers.
  assert.equal(s.cacCents, 750);
});

test("the CAC and the renewal rate are empty when there is nothing to divide by", () => {
  const s = summarizeMonth(month({ marketing_cents: 5000 }));
  assert.equal(s.cacCents, null);
  assert.equal(s.renewal, null);
  assert.equal(s.resultCents, 0);
});

test("renewal adds both plans and keeps each one apart", () => {
  assert.equal(renewalRate(3, 2), 67);
  const r = renewalOver([
    month({ due_monthly: 4, renewed_monthly: 3 }),
    month({ due_monthly: 6, renewed_monthly: 3, due_annual: 2, renewed_annual: 2 }),
  ]);
  assert.deepEqual(r, { all: 67, monthly: 60, annual: 100, due: 12 });
});

test("amounts accept a dollar sign, thousands and a decimal comma", () => {
  assert.equal(amountToCents("25"), 2500);
  assert.equal(amountToCents("$12.50"), 1250);
  assert.equal(amountToCents("12,50"), 1250);
  assert.equal(amountToCents("1,200"), 120000);
  assert.equal(amountToCents("1,200.75"), 120075);
  assert.equal(amountToCents("12.345"), null);
  assert.equal(amountToCents("-5"), null);
  assert.equal(amountToCents("doce"), null);
});

test("an expense needs a date from 2026, a positive amount, a category and a description", () => {
  const ok = expenseSchema.safeParse({
    spent_on: "2026-12-05",
    amount: "45.00",
    category: "marketing",
    description: "  Anuncios en Instagram  ",
  });
  assert.equal(ok.success, true);
  assert.deepEqual(ok.data, {
    spent_on: "2026-12-05",
    amount: 4500,
    category: "marketing",
    description: "Anuncios en Instagram",
  });
  for (const bad of [
    { spent_on: "2025-12-31", amount: "1", category: "otros", description: "Viejo" },
    { spent_on: "2026-02-31", amount: "1", category: "otros", description: "No existe" },
    { spent_on: "2026-13-01", amount: "1", category: "otros", description: "No existe" },
    { spent_on: "2026-12-05", amount: "0", category: "otros", description: "Nada" },
    { spent_on: "2026-12-05", amount: "10", category: "comida", description: "Almuerzo" },
    { spent_on: "2026-12-05", amount: "10", category: "otros", description: "x" },
  ])
    assert.equal(expenseSchema.safeParse(bad).success, false, JSON.stringify(bad));
  assert.equal(
    expenseSchema.safeParse({ spent_on: "2026-02-31", amount: "1", category: "otros", description: "Mal" }).error
      ?.issues[0].message,
    "Esa fecha no existe.",
  );
  assert.equal(
    expenseSchema.safeParse({ spent_on: "2028-02-29", amount: "1", category: "otros", description: "Bisiesto" }).success,
    true,
  );
});

test("today is Panama's date, five hours behind UTC", () => {
  assert.equal(panamaToday(new Date("2026-12-06T04:30:00Z")), "2026-12-05");
  assert.equal(panamaToday(new Date("2026-12-06T05:00:00Z")), "2026-12-06");
});
