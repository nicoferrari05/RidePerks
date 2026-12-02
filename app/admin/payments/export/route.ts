import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/platform/data";
import { getSupabaseAdmin } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";

type Paid = {
  id: string;
  paid_at: string;
  plan: string;
  amount_cents: number;
  transaction_id: string | null;
  full_name: string | null;
  email: string | null;
};

// Pagos → Resumen para facturar: one month's paid orders as CSV (Panama
// time), with what each invoice needs. ?month=YYYY-MM
export async function GET(request: NextRequest) {
  await requireAdmin();
  const month = request.nextUrl.searchParams.get("month") || "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
    return new Response("Mes inválido.", { status: 400 });
  const { data, error } = await getSupabaseAdmin().rpc("rp_admin_paid_orders", {
    p_month: month + "-01",
  });
  if (error) return new Response("No pudimos generar el archivo.", { status: 503 });
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Panama",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  // Quote every cell and neutralize spreadsheet formulas (=, +, -, @).
  const cell = (value: string) =>
    '"' + value.replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""') + '"';
  const rows = (data || []) as Paid[];
  const total = rows.reduce((sum, r) => sum + r.amount_cents, 0);
  const lines = [
    ["Fecha de pago", "Conductor", "Correo", "Concepto", "Monto (USD)", "Referencia", "Transacción Yappy"],
    ...rows.map((r) => [
      date.format(new Date(r.paid_at)),
      r.full_name || "",
      r.email || "",
      r.plan === "annual" ? "Membresía RidePerks anual" : "Membresía RidePerks mensual",
      (r.amount_cents / 100).toFixed(2),
      r.id,
      r.transaction_id || "",
    ]),
    ["", "", "", "Total", (total / 100).toFixed(2), rows.length + " pagos", ""],
  ].map((l) => l.map(cell).join(","));
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="rideperks-pagos-' + month + '.csv"',
      "Cache-Control": "private, no-store",
    },
  });
}
