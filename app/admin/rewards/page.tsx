import { requireAdmin } from "@/lib/platform/data";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import AdminShell from "@/components/platform/AdminShell";
import { ChallengeForm } from "@/components/platform/RewardsAdminForms";
import { Heading } from "@/components/platform/ui";
import { Button } from "@/components/ui/button";
import { toggleChallenge } from "@/lib/platform/admin-rewards-actions";
import { categories, dateLabel } from "@/lib/platform/types";
export const metadata = {
  title: "Recompensas · RidePerks Admin",
  robots: { index: false, follow: false },
};

const kinds: Record<string, string> = {
  uses: "usos",
  businesses: "comercios distintos",
  category: "usos en",
  referrals: "invitados que pagan",
};
const day = (d: string) => dateLabel(d + "T12:00:00-05:00");
const monthName = (month: string) =>
  new Intl.DateTimeFormat("es-PA", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(month + "T12:00:00Z"),
  );

export default async function Page() {
  await requireAdmin();
  const db = getSupabaseAdmin();
  const head = { count: "exact" as const, head: true };
  const [challenges, winners, referrals, rewarded, completed] = await Promise.all([
    db
      .from("rp_challenges")
      .select("id,title,description,kind,category,target,points,starts_on,ends_on,is_active")
      .order("ends_on", { ascending: false })
      .limit(30),
    db
      .from("rp_monthly_winners")
      .select("month,points,rp_profiles(full_name,show_in_ranking)")
      .order("month", { ascending: false })
      .limit(12),
    db.from("rp_referrals").select("referred_id", head),
    db.from("rp_referrals").select("referred_id", head).not("rewarded_at", "is", null),
    db.from("rp_points").select("id", head).eq("reason", "challenge"),
  ]);
  if (challenges.error || winners.error)
    throw new Error("No pudimos cargar las recompensas.");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Panama" }).format(new Date());
  return (
    <AdminShell>
      <Heading title="Recompensas">
        Retos, conductor del mes e invitaciones. El conductor del mes se elige
        solo el día 1 de cada mes y recibe un mes gratis.
      </Heading>
      <ul className="rp-admin-facts">
        <li>{referrals.count ?? 0} registros con código de invitación</li>
        <li data-ok="">{rewarded.count ?? 0} ya pagaron (un mes gratis para quien invitó)</li>
        <li>{completed.count ?? 0} retos completados</li>
      </ul>
      <section className="rp-panel">
        <h2>Nuevo reto</h2>
        <ChallengeForm today={today} />
      </section>
      <h2>Retos</h2>
      {challenges.data.length ? (
        <div className="rp-list">
          {challenges.data.map((c) => {
            const over = c.ends_on < today;
            return (
              <div className="rp-list-row" key={c.id}>
                <div className="rp-admin-row-main">
                  <div>
                    <h3>{c.title}</h3>
                    <p>
                      {c.target} {kinds[c.kind]}
                      {c.kind === "category" ? " " + (categories[c.category || ""] || c.category) : ""} ·{" "}
                      {c.points} puntos · {day(c.starts_on)} al {day(c.ends_on)}
                    </p>
                    {c.description && <p className="rp-muted">{c.description}</p>}
                  </div>
                  <span className={"rp-badge " + (c.is_active && !over ? "good" : "")}>
                    {over ? "Terminado" : c.is_active ? "Activo" : "Pausado"}
                  </span>
                </div>
                {!over && (
                  <form action={toggleChallenge}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="active" value={c.is_active ? "false" : "true"} />
                    <Button type="submit" variant="secondary">
                      {c.is_active ? "Pausar" : "Reanudar"}
                    </Button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="rp-muted">Todavía no hay retos.</p>
      )}
      <h2>Conductores del mes</h2>
      {winners.data.length ? (
        <div className="rp-list">
          {winners.data.map((w) => {
            const p = w.rp_profiles as unknown as {
              full_name: string;
              show_in_ranking: boolean;
            } | null;
            return (
              <div className="rp-list-row" key={w.month}>
                <div>
                  <h3>{monthName(w.month)}</h3>
                  <p>
                    {p?.full_name || "Cuenta cerrada"} · {w.points} puntos ·{" "}
                    {p?.show_in_ranking ? "acepta mostrar su nombre" : "nombre oculto"}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="rp-muted">Aún no hay ganadores. El primero se elige el 1 del próximo mes.</p>
      )}
    </AdminShell>
  );
}
