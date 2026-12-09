import Link from "next/link";
import { requireAdmin, currentProfile } from "@/lib/platform/data";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import {
  BenefitReview,
  BusinessChangeReview,
} from "@/components/platform/AccessForms";
import { Heading, Empty } from "@/components/platform/ui";
import AdminShell from "@/components/platform/AdminShell";
import { categories } from "@/lib/platform/types";
export const metadata = {
  title: "Revisiones · RidePerks",
  robots: { index: false, follow: false },
};
export default async function Page() {
  await requireAdmin();
  const { data, error } = await getSupabaseAdmin()
    .from("rp_benefit_revisions")
    .select("*,rp_businesses(name)")
    .eq("status", "pending")
    .order("created_at")
    .limit(50);
  if (error) throw new Error("No pudimos cargar las propuestas.");
  const changes = await getSupabaseAdmin()
    .from("rp_business_changes")
    .select("*,rp_businesses(name,address,category)")
    .eq("status", "pending")
    .order("created_at")
    .limit(50);
  if (changes.error) throw new Error("No pudimos cargar los cambios.");
  // Approving needs the admin's own identity; say so only when it's missing.
  const me = await currentProfile();
  const identity = me
    ? await getSupabaseAdmin()
        .from("rp_admin_users")
        .select("user_id")
        .eq("user_id", me.id)
        .eq("is_active", true)
        .maybeSingle()
    : null;
  const linked = Boolean(identity?.data);
  return (
    <AdminShell>
      <Heading title="Revisiones">
        Beneficios y cambios de datos que proponen los comercios, del más
        antiguo al más reciente.
      </Heading>
      {!linked && (data.length > 0 || changes.data.length > 0) && (
        <p className="rp-admin-warning">
          Para aprobar necesitas tu identidad administrativa.{" "}
          <Link href="/admin/access" className="rp-text-link">
            Vincularla ahora
          </Link>
        </p>
      )}
      {!data.length && !changes.data.length && (
        <Empty title="No hay propuestas pendientes">
          <p>
            Los beneficios nuevos y los cambios de datos de los comercios
            aparecerán aquí.
          </p>
        </Empty>
      )}
      {changes.data.map((c) => (
        <article key={c.id} className="rp-panel rp-stack">
          <p className="rp-muted">
            Cambio de datos ·{" "}
            <Link className="rp-text-link" href={"/admin/businesses/" + c.business_id}>
              {c.rp_businesses.name}
            </Link>
          </p>
          <h2>{c.payload.name}</h2>
          <p className="rp-muted">
            Actual: {c.rp_businesses.name} · {c.rp_businesses.address} ·{" "}
            {categories[c.rp_businesses.category]}
          </p>
          <p>
            <strong>Propuesto:</strong> {c.payload.name} · {c.payload.address}{" "}
            · {categories[c.payload.category]}
          </p>
          <BusinessChangeReview id={c.id} />
        </article>
      ))}
      {data.map((r) => (
        <article key={r.id} className="rp-panel rp-stack">
          <p className="rp-muted">
            {r.benefit_id ? "Cambio a un beneficio" : "Beneficio nuevo"} ·{" "}
            <Link className="rp-text-link" href={"/admin/businesses/" + r.business_id}>
              {r.rp_businesses.name}
            </Link>
          </p>
          <h2>{r.payload.title}</h2>
          <p>
            <strong>{r.payload.discount_label}</strong> ·{" "}
            {categories[r.payload.category]}
          </p>
          {r.payload.description && <p>{r.payload.description}</p>}
          {r.payload.terms && (
            <p className="whitespace-pre-line">{r.payload.terms}</p>
          )}
          <p className="rp-muted">
            Desde {r.payload.valid_from || "sin fecha inicial"} hasta{" "}
            {r.payload.valid_until || "sin fecha final"}. Límite mensual:{" "}
            {r.payload.monthly_limit || "sin límite"}. Ahorro fijo:{" "}
            {r.payload.savings_amount === ""
              ? "sin importe"
              : r.payload.savings_amount}
            .
          </p>
          <BenefitReview id={r.id} />
        </article>
      ))}
    </AdminShell>
  );
}
