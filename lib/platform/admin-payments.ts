import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { allRows } from "./all-rows";
import { likeLiteral, likePattern } from "./query-safety";

// Admin → Pagos: the orders, searched and paged, and what each month brought.

export const PAYMENT_VIEWS = ["all", "paid", "pending", "other"] as const;
export type PaymentView = (typeof PAYMENT_VIEWS)[number];
export const ORDERS_PAGE = 30;
const UNPAID = ["expired", "rejected", "cancelled"];

export type Order = {
  id: string;
  driver_id: string;
  name: string;
  status: string;
  amount_cents: number;
  plan: string;
  created_at: string;
  paid_at: string | null;
  period_end: string | null;
  /** Never paid, and old enough that Yappy won't confirm it anymore. */
  removable: boolean;
};

const COLUMNS = "id,driver_id,status,amount_cents,plan,created_at,paid_at,period_end";

export async function loadOrders(view: PaymentView, q: string, page: number) {
  const db = getSupabaseAdmin();
  // A reference is letters and digits with at least one digit; a name isn't.
  const reference = /^(?=.*\d)[a-zA-Z0-9]{4,15}$/.test(q);
  let query = db
    .from("rp_payment_orders")
    .select(
      COLUMNS + (q && !reference ? ",rp_profiles!inner(full_name)" : ",rp_profiles(full_name)"),
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .range(page * ORDERS_PAGE, page * ORDERS_PAGE + ORDERS_PAGE - 1);
  if (view === "paid" || view === "pending") query = query.eq("status", view);
  if (view === "other") query = query.in("status", UNPAID);
  if (q && reference) query = query.ilike("id", likeLiteral(q) + "%");
  if (q && !reference) query = query.ilike("rp_profiles.full_name", likePattern(q));
  const { data, count, error } = await query;
  if (error) throw new Error("No pudimos cargar los pagos.");
  const week = new Date(Date.now() - 7 * 86400000).toISOString();
  return {
    total: count || 0,
    list: (
      (data || []) as unknown as (Omit<Order, "name" | "removable"> & {
        rp_profiles: { full_name: string } | null;
      })[]
    ).map(
      ({ rp_profiles: person, ...o }): Order => ({
        ...o,
        name: person?.full_name || "Conductor",
        removable: UNPAID.includes(o.status) && o.created_at < week,
      }),
    ),
  };
}

// "2026-11" for the Panama month of a date.
const panamaMonthOf = (d: Date) => new Date(d.getTime() - 5 * 3600000).toISOString().slice(0, 7);

/** This month and the two before: payments and what they add up to. */
export async function loadBilling(now = new Date()) {
  const [y, m] = panamaMonthOf(now).split("-").map(Number);
  const months = [0, 1, 2].map((back) =>
    new Date(Date.UTC(y, m - 1 - back, 1)).toISOString().slice(0, 7),
  );
  const paid = await allRows((from, to) =>
    getSupabaseAdmin()
      .from("rp_payment_orders")
      .select("paid_at,amount_cents")
      .eq("status", "paid")
      .gte("paid_at", new Date(months[2] + "-01T00:00:00-05:00").toISOString())
      .order("id")
      .range(from, to),
  );
  if (paid.error) throw new Error("No pudimos cargar los pagos.");
  const totals = new Map(months.map((month) => [month, { month, count: 0, cents: 0 }]));
  for (const o of paid.data) {
    const t = totals.get(panamaMonthOf(new Date(o.paid_at)));
    if (t) {
      t.count++;
      t.cents += o.amount_cents;
    }
  }
  return [...totals.values()];
}
