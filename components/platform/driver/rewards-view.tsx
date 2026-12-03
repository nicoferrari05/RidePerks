import { Empty, SubHeader } from "@/components/platform/ui";
import {
  AddReferralCode,
  RankingToggle,
  RedeemOptions,
  ShareInvite,
} from "@/components/platform/RewardsForms";
import {
  EARN_RULES,
  REASONS,
  REDEEM_OPTIONS,
  type RewardsData,
} from "@/lib/platform/rewards";
import { dateLabel } from "@/lib/platform/types";

// Recompensas (/driver/rewards): points, invitations, challenges and the
// driver of the month. Same content as the app's rewards screen.

const monthName = (month: string) =>
  new Intl.DateTimeFormat("es-PA", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(month + "T12:00:00Z"));

const points = (n: number) => n.toLocaleString("es-PA") + (Math.abs(n) === 1 ? " punto" : " puntos");

export function RewardsView({ data: d }: { data: RewardsData }) {
  return (
    <div className="rp-stack">
      <SubHeader back="/driver/profile" backLabel="Volver a Cuenta" title="Recompensas" />
      <section className="rp-hero">
        <p className="rp-hero-label">Tus puntos</p>
        <p className="rp-hero-value">{d.balance.toLocaleString("es-PA")}</p>
        <p className="rp-hero-label">
          Este mes llevas {points(d.monthPoints)}. Quien más suma gana un mes
          gratis.
        </p>
      </section>

      <section>
        <h2 className="rp-menu-title">Cambia tus puntos por días gratis</h2>
        <RedeemOptions balance={d.balance} canRedeem={d.canRedeem} options={REDEEM_OPTIONS} />
        {!d.canRedeem && (
          <p className="rp-muted">
            Ahora no necesitas pagar membresía. Guarda tus puntos: podrás
            canjearlos cuando la necesites.
          </p>
        )}
      </section>

      <section className="rp-brand-card rp-stack">
        <h2>
          Invita y gana <span className="rp-accent">un mes gratis.</span>
        </h2>
        <p className="rp-muted">
          Comparte tu código con otros conductores. Cuando alguien se registra
          con él y hace su primer pago, ganas un mes de membresía y 100 puntos.
        </p>
        <ShareInvite code={d.code} link={d.link} />
        <p className="rp-muted">
          {d.referred === 0
            ? "Todavía no has invitado a nadie."
            : (d.referred === 1 ? "1 conductor se registró" : d.referred + " conductores se registraron") +
              " con tu código · " +
              (d.referredPaid === 1 ? "1 ya pagó." : d.referredPaid + " ya pagaron.")}
        </p>
        {d.canAddCode && (
          <details className="rp-rate">
            <summary className="rp-text-link">¿Te invitó otro conductor?</summary>
            <AddReferralCode />
          </details>
        )}
      </section>

      <section>
        <h2 className="rp-menu-title">Retos</h2>
        {d.challenges.length ? (
          <div className="rp-list">
            {d.challenges.map((c) => (
              <div className="rp-list-row rp-challenge" key={c.id}>
                <div className="rp-challenge-head">
                  <h3>{c.title}</h3>
                  <span className={"rp-badge" + (c.done ? " good" : "")}>
                    {c.done ? "Completado" : "+" + c.points}
                  </span>
                </div>
                {c.description && <p className="rp-muted">{c.description}</p>}
                <div
                  className="rp-meter"
                  role="progressbar"
                  aria-label={c.title}
                  aria-valuemin={0}
                  aria-valuemax={c.target}
                  aria-valuenow={c.progress}
                >
                  <span style={{ width: (100 * c.progress) / c.target + "%" }} />
                </div>
                <p className="rp-muted">
                  {c.progress} de {c.target} · hasta el {dateLabel(c.ends_on + "T12:00:00-05:00")}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <Empty title="No hay retos activos">
            <p>Te avisaremos cuando haya uno nuevo.</p>
          </Empty>
        )}
      </section>

      <section className="rp-panel">
        <h2>Conductor del mes</h2>
        <p className="rp-muted">
          El conductor que más puntos suma en el mes por usar beneficios,
          completar retos e invitar gana un mes de membresía. Los pagos no
          cuentan para este premio.
        </p>
        {d.winner && (
          <p>
            <strong>{monthName(d.winner.month)}:</strong>{" "}
            {d.winner.you
              ? "¡ganaste tú! Sumamos un mes a tu membresía."
              : (d.winner.name || "un conductor que prefirió no mostrar su nombre") +
                ", con " +
                points(d.winner.points) +
                "."}
          </p>
        )}
        <RankingToggle show={d.showInRanking} />
      </section>

      <section>
        <h2 className="rp-menu-title">Cómo sumar puntos</h2>
        <div className="rp-list">
          {EARN_RULES.map((r) => (
            <div className="rp-list-row rp-use" key={r.label}>
              <div className="rp-use-main">
                <div>
                  <h3>{r.label}</h3>
                  <p>{r.note}</p>
                </div>
                <span className="rp-amount plain">{r.points}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {d.history.length > 0 && (
        <section>
          <h2 className="rp-menu-title">Movimientos</h2>
          <div className="rp-list">
            {d.history.map((h, i) => (
              <div className="rp-list-row rp-use" key={i}>
                <div className="rp-use-main">
                  <div>
                    <h3>{REASONS[h.reason] || "Puntos"}</h3>
                    <p>{dateLabel(h.created_at)}</p>
                  </div>
                  <span className={"rp-amount" + (h.points < 0 ? " plain" : "")}>
                    {(h.points > 0 ? "+" : "") + h.points}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
