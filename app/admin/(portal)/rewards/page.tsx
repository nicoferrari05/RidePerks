import { requireAdmin } from "@/lib/platform/data";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { ChallengeForm } from "@/components/platform/RewardsAdminForms";
import { ConfirmButton, QuickButton } from "@/components/platform/admin/Dialogs";
import { ListHead } from "@/components/platform/admin/ListHead";
import { toggleChallenge } from "@/lib/platform/admin-rewards-actions";
import { removeChallenge } from "@/lib/platform/admin-cleanup-actions";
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
const monthName = (month: string) => {
  const text = new Intl.DateTimeFormat("es-PA", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(month + "T12:00:00Z"));
  return text.charAt(0).toUpperCase() + text.slice(1);
};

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
    <section className="rp-stack">
      <div className="rp-stack tight">
        <ListHead title="Recompensas" more />
        <dl className="rp-metrics three">
          <div>
            <dt>Invitados</dt>
            <dd>{referrals.count ?? 0}</dd>
          </div>
          <div>
            <dt>Ya pagaron</dt>
            <dd>{rewarded.count ?? 0}</dd>
          </div>
          <div>
            <dt>Retos cumplidos</dt>
            <dd>{completed.count ?? 0}</dd>
          </div>
        </dl>
      </div>
      <div className="rp-stack tight">
        <h2>Retos</h2>
        <details className="rp-admin-help" open={!challenges.data.length}>
          <summary>Nuevo reto</summary>
          <ChallengeForm today={today} />
        </details>
        {challenges.data.length > 0 && (
          <ul className="rp-admin-queue">
            {challenges.data.map((c) => {
              const over = c.ends_on < today;
              const ahead = c.starts_on > today;
              return (
                <li className="rp-admin-request plain" key={c.id}>
                  <div className="rp-admin-request-text">
                    <h3>{c.title}</h3>
                    <p>
                      {c.target} {kinds[c.kind]}
                      {c.kind === "category"
                        ? " " + (categories[c.category || ""] || c.category)
                        : ""}{" "}
                      · {c.points} puntos
                    </p>
                    <p>
                      {over
                        ? "Terminó el " + day(c.ends_on)
                        : (ahead ? "Empieza el " + day(c.starts_on) + ", h" : "H") +
                          "asta el " +
                          day(c.ends_on)}
                      {!over && !c.is_active && " · En pausa"}
                    </p>
                    {c.description && <p>{c.description}</p>}
                  </div>
                  <div className="rp-admin-answers">
                    {!over && (
                      <QuickButton
                        action={toggleChallenge}
                        fields={{ id: c.id, active: c.is_active ? "false" : "true" }}
                        label={c.is_active ? "Pausar" : "Reanudar"}
                        look={{ variant: c.is_active ? "secondary" : "default", size: "md" }}
                      />
                    )}
                    <ConfirmButton
                      action={removeChallenge}
                      fields={{ id: c.id }}
                      label="Eliminar"
                      title={"¿Eliminar «" + c.title + "»?"}
                      text="Los conductores dejan de verlo. Los puntos que ya dio se quedan."
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="rp-stack tight">
        <h2>Conductor del mes</h2>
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
                    <h3>{p?.full_name || "Cuenta eliminada"}</h3>
                    <p>
                      {monthName(w.month)} · {w.points} puntos
                      {p && !p.show_in_ranking ? " · pidió ocultar su nombre" : ""}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="rp-muted">
            Se elige solo el día 1 de cada mes y recibe un mes gratis.
          </p>
        )}
      </div>
    </section>
  );
}
