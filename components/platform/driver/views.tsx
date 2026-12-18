import Link from "next/link";
import { ArrowUpRight, Phone, QrCode, Search, Trash2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import { Button } from "@/components/ui/button";
import SavingsCard from "@/components/platform/SavingsCard";
import BenefitCode from "@/components/platform/BenefitCode";
import BusinessMap from "@/components/platform/map/BusinessMap";
import SuggestBusiness from "@/components/platform/SuggestBusiness";
import {
  directionsLink,
  placeName,
  type Branch,
  type Place,
} from "@/lib/platform/map-area";
import {
  FavoriteButton,
  FeedbackForm,
  PaidForm,
  SummaryEmailToggle,
} from "@/components/platform/AppForms";
import { NotificationBell } from "@/components/platform/notifications";
import { DistanceTag, NearbyList } from "@/components/platform/NearbyList";
import { ThemeSetting } from "@/components/platform/theme";
import SetupProgress, { type SetupStep } from "@/components/ui/setup-progress";
import {
  canRate,
  driverSetupSteps,
  needsPaid,
  type MembershipNotice,
} from "@/lib/platform/driver-rules";
import { savingsLine } from "@/lib/platform/savings";
import {
  BenefitCard,
  BusinessMark,
  Empty,
  MenuLink,
  SubHeader,
  type CatalogBenefit,
} from "@/components/platform/ui";
import { logout } from "@/lib/platform/auth-actions";
import { dayLabel, dayNames, todayIndex } from "@/lib/platform/hours";
import {
  categories,
  dateLabel,
  initials,
  money,
  platforms,
  statuses,
  type Benefit,
  type Profile,
  type Redemption,
  type WeekHours,
} from "@/lib/platform/types";

// Presentational screens for the driver side. Pages fetch, these render, so
// the same markup can be previewed with sample data.

type Savings = { total: number; count: number };

const comingSoon = (
  <Empty title="Próximamente">
    <p>
      Estamos cerrando los últimos detalles con los comercios aliados. Muy
      pronto vas a encontrar aquí descuentos en combustible, comida y taller.
    </p>
  </Empty>
);

function UseRow({
  r,
  rate = false,
  paid = false,
}: {
  r: Redemption;
  rate?: boolean;
  /** A percentage use waiting for "¿Cuánto pagaste?". */
  paid?: boolean;
}) {
  return (
    <div className="rp-list-row rp-use">
      <div className="rp-use-main">
        <div>
          <h3>{r.benefit_title}</h3>
          <p>
            {r.business_name} · {dateLabel(r.redeemed_at)}
          </p>
        </div>
        <span
          className={"rp-amount" + (r.savings_amount === null ? " plain" : "")}
        >
          {r.savings_amount === null
            ? paid
              ? "Sin monto"
              : "Usado"
            : money(Number(r.savings_amount))}
        </span>
      </div>
      {paid && (
        <details className="rp-rate">
          <summary className="rp-text-link">Anota cuánto pagaste</summary>
          <PaidForm
            id={r.id}
            percent={Number(r.savings_percent)}
            cap={r.savings_cap == null ? null : Number(r.savings_cap)}
          />
        </details>
      )}
      {rate && (
        <details className="rp-rate">
          <summary className="rp-text-link">Calificar este uso</summary>
          <FeedbackForm id={r.id} />
        </details>
      )}
    </div>
  );
}

/** A benefit for Inicio's quick access: last used or saved (#8). */
export type QuickBenefit = CatalogBenefit & { recent: boolean };

// The benefits a driver will most likely use next, two taps from Inicio to
// their code: tap the row, then "Generar mi código".
function QuickAccess({ items }: { items: QuickBenefit[] }) {
  return (
    <section>
      <div className="rp-section-head">
        <h2>Tu código en dos toques</h2>
      </div>
      <div className="rp-grid">
        {items.map((b) => (
          <Link
            key={b.id}
            className="rp-benefit rp-quick"
            href={"/driver/benefits/" + b.id}
            aria-label={
              (b.recent ? "Usado hace poco: " : "Guardado: ") +
              b.discount_label +
              " en " +
              b.rp_businesses.name
            }
          >
            <BusinessMark category={b.category} logo={b.logo} />
            <div>
              <strong>{b.discount_label}</strong>
              <span>{b.rp_businesses.name}</span>
              <span className="rp-quick-tag">
                {b.recent ? "Usado hace poco" : "Guardado"}
              </span>
            </div>
            <QrCode size={22} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}

// A suspended account gets one way out; otherwise the setup checklist shows
// until every step is done.
function NextStep({
  profile: p,
  steps,
}: {
  profile: Profile;
  steps: SetupStep[];
}) {
  if (p.status === "suspended")
    return (
      <section className="rp-callout">
        <h2>Tu cuenta necesita atención</h2>
        <p>Escríbenos para revisar el estado de tu cuenta.</p>
        <Link
          href="/driver/help"
          className={buttonVariants({ variant: "default", size: "lg" })}
        >
          Obtener ayuda
        </Link>
      </section>
    );
  if (steps.every((s) => s.completed)) return null;
  return <SetupProgress steps={steps} />;
}

export function DashboardView({
  profile: p,
  monthly,
  total,
  history,
  featured,
  quick = [],
  live,
  hasAccess,
  verificationPending = false,
  unread = 0,
  points = null,
  membership = null,
  hadMembership = false,
}: {
  profile: Profile;
  /** "Tu membresía vence…" with a renew button (membershipNotice). */
  membership?: MembershipNotice | null;
  /** Paid before: a lapsed membership is renewed from the card. */
  hadMembership?: boolean;
  monthly: Savings;
  total: Savings;
  history: Redemption[];
  featured: CatalogBenefit[];
  /** Last used and saved benefits, still in the catalog (#8). */
  quick?: QuickBenefit[];
  live: boolean;
  hasAccess: boolean;
  verificationPending?: boolean;
  unread?: number;
  /** Rewards points; null hides the card. */
  points?: number | null;
}) {
  const steps = driverSetupSteps({
    profile: p,
    hasAccess: hasAccess || hadMembership,
    verificationPending,
    hasUsedBenefit: history.length > 0,
  });
  return (
    <div className="rp-stack">
      <header className="rp-hello">
        <Link
          href="/driver/profile"
          className="rp-avatar"
          aria-label="Tu cuenta"
        >
          {initials(p.full_name)}
        </Link>
        <div>
          <h1>Hola, {p.full_name.split(" ")[0] || "conductor"}</h1>
          <span>
            {new Intl.DateTimeFormat("es-PA", {
              weekday: "long",
              day: "numeric",
              month: "long",
              timeZone: "America/Panama",
            }).format(new Date())}
          </span>
        </div>
        <NotificationBell href="/driver/notifications" unread={unread} />
      </header>
      {membership && p.status !== "suspended" && (
        <section className="rp-panel rp-stack tight rp-renew" aria-live="polite">
          <h2>{membership.title}</h2>
          <p className="rp-muted">{membership.body}</p>
          <Link
            href="/driver/membership#pagar"
            className={buttonVariants({ size: "lg", className: "w-full" })}
          >
            {membership.action}
          </Link>
        </section>
      )}
      <NextStep profile={p} steps={steps} />
      {live && quick.length > 0 && p.status !== "suspended" && (
        <QuickAccess items={quick} />
      )}
      <SavingsCard monthly={monthly} total={total} />
      {points !== null && p.status !== "suspended" && (
        <Link href="/driver/rewards" className="rp-brand-card rp-rewards-link">
          <span className="rp-rewards-points">
            {points.toLocaleString("es-PA")} {points === 1 ? "punto" : "puntos"}
          </span>
          <span>Invita a un conductor y gana un mes gratis.</span>
          <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
      )}
      <section>
        <div className="rp-section-head">
          <h2>Para tu próxima parada</h2>
          {live && featured.length > 0 && (
            <Link className="rp-text-link" href="/driver/benefits">
              Ver todos
            </Link>
          )}
        </div>
        {live && featured.length ? (
          <div className="rp-rail">
            {featured.map((b) => (
              <BenefitCard key={b.id} benefit={b} />
            ))}
          </div>
        ) : (
          comingSoon
        )}
      </section>
      <section>
        <div className="rp-section-head">
          <h2>Últimos usos</h2>
          {history.length > 0 && (
            <Link className="rp-text-link" href="/driver/history">
              Ver todos
            </Link>
          )}
        </div>
        {history.length ? (
          <div className="rp-list">
            {history.slice(0, 3).map((r) => (
              <UseRow key={r.id} r={r} />
            ))}
          </div>
        ) : (
          <Empty title="Tu primer ahorro está por venir">
            <p>Cuando un comercio confirme tu código, aparecerá aquí.</p>
          </Empty>
        )}
      </section>
    </div>
  );
}

function CatalogTabs({ current }: { current: "benefits" | "directory" }) {
  return (
    <nav className="rp-segmented" aria-label="Catálogo">
      <Link
        href="/driver/benefits"
        aria-current={current === "benefits" ? "page" : undefined}
      >
        Beneficios
      </Link>
      <Link
        href="/driver/directory"
        aria-current={current === "directory" ? "page" : undefined}
      >
        Comercios
      </Link>
    </nav>
  );
}

export type CatalogFilter = {
  q: string;
  category: string;
  open: boolean;
  saved: boolean;
};

function filterHref(base: string, f: CatalogFilter, change: Partial<CatalogFilter>) {
  const next = { ...f, ...change };
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.category) params.set("category", next.category);
  if (next.open) params.set("open", "1");
  if (next.saved) params.set("saved", "1");
  const query = params.toString();
  return base + (query ? "?" + query : "");
}

// Search box plus filter chips. Plain links and a GET form: works before the
// page's JavaScript arrives.
function CatalogFilters({
  base,
  filter,
  withCategories,
  label,
}: {
  base: string;
  filter: CatalogFilter;
  withCategories: boolean;
  label: string;
}) {
  return (
    <div className="rp-stack tight">
      <form className="rp-search" action={base} role="search">
        <Search aria-hidden="true" />
        <label htmlFor="q" className="sr-only">
          {label}
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={filter.q}
          placeholder={label}
          maxLength={60}
          enterKeyHint="search"
        />
        {filter.category && (
          <input type="hidden" name="category" value={filter.category} />
        )}
        {filter.open && <input type="hidden" name="open" value="1" />}
        {filter.saved && <input type="hidden" name="saved" value="1" />}
      </form>
      <nav className="rp-category-chips" aria-label="Filtros">
        <Link
          href={filterHref(base, filter, { open: !filter.open })}
          aria-current={filter.open ? "page" : undefined}
        >
          Abierto ahora
        </Link>
        <Link
          href={filterHref(base, filter, { saved: !filter.saved })}
          aria-current={filter.saved ? "page" : undefined}
        >
          Favoritos
        </Link>
        {withCategories &&
          Object.entries(categories).map(([v, l]) => (
            <Link
              key={v}
              aria-current={filter.category === v ? "page" : undefined}
              href={filterHref(base, filter, {
                category: filter.category === v ? "" : v,
              })}
            >
              {l}
            </Link>
          ))}
      </nav>
    </div>
  );
}

function noMatches(base: string, filter: CatalogFilter) {
  const filtered = filter.q || filter.category || filter.open || filter.saved;
  return (
    <Empty
      title={
        filter.saved && !filter.q && !filter.category && !filter.open
          ? "Todavía no tienes favoritos"
          : "No encontramos resultados"
      }
      href={filtered ? base : undefined}
      label="Quitar filtros"
    >
      <p>
        {filter.saved && !filter.q && !filter.category && !filter.open
          ? "Toca el corazón en un beneficio o comercio para guardarlo aquí."
          : "Prueba con otra palabra o quita algún filtro."}
      </p>
    </Empty>
  );
}

export function BenefitsView({
  live,
  benefits,
  filter,
}: {
  live: boolean;
  benefits: CatalogBenefit[];
  filter: CatalogFilter;
}) {
  return (
    <div className="rp-stack">
      <h1>Beneficios</h1>
      <CatalogTabs current="benefits" />
      {live ? (
        <>
          <CatalogFilters
            base="/driver/benefits"
            filter={filter}
            withCategories
            label="Buscar beneficios o comercios"
          />
          {benefits.length ? (
            <div className="rp-grid">
              {benefits.map((b) => (
                <BenefitCard key={b.id} benefit={b} />
              ))}
            </div>
          ) : (
            noMatches("/driver/benefits", filter)
          )}
        </>
      ) : (
        comingSoon
      )}
      <SuggestBusiness />
    </div>
  );
}

export type DirectoryBusiness = {
  id: string;
  name: string;
  description: string;
  category: string;
  address: string;
  phone: string | null;
  latitude: number | null;
  longitude: number | null;
  branches: Branch[];
  logo: string | null;
  photos: string[];
  status: string | null;
  saved: boolean;
};

/** A business's other locations, folded under its card. */
function Branches({ name, branches }: { name: string; branches: Branch[] }) {
  if (!branches.length) return null;
  return (
    <details className="rp-branches">
      <summary>
        {branches.length === 1
          ? "1 sucursal más"
          : branches.length + " sucursales más"}
      </summary>
      <ul>
        {branches.map((r, i) => (
          <li key={i}>
            <div>
              <strong>{placeName({ label: r.label, main: false })}</strong>
              <p className="rp-muted">{r.address}</p>
            </div>
            <a
              className="rp-text-link"
              href={directionsLink({ name, ...r })}
              target="_blank"
              rel="noopener noreferrer"
            >
              Cómo llegar <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

function OpenStatus({ status }: { status: string | null }) {
  if (!status) return null;
  return (
    <span className={"rp-open" + (status.startsWith("Abierto") ? " on" : "")}>
      {status}
    </span>
  );
}

function Photos({ urls, name }: { urls: string[]; name: string }) {
  if (!urls.length) return null;
  return (
    <div className="rp-photos">
      {urls.map((url, i) => (
        // Public catalog photos from Supabase Storage; sizes are already small.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={url}
          src={url}
          alt={name + ", foto " + (i + 1)}
          loading="lazy"
          decoding="async"
        />
      ))}
    </div>
  );
}

export function DirectoryView({
  live,
  businesses,
  filter,
}: {
  live: boolean;
  businesses: DirectoryBusiness[];
  filter: CatalogFilter;
}) {
  return (
    <div className="rp-stack">
      <h1>Beneficios</h1>
      <CatalogTabs current="directory" />
      {live && <BusinessMap businesses={businesses} />}
      {live && (
        <CatalogFilters
          base="/driver/directory"
          filter={filter}
          withCategories={false}
          label="Buscar comercios"
        />
      )}
      {!live ? (
        comingSoon
      ) : businesses.length ? (
        <NearbyList items={businesses}>
          {businesses.map((b) => (
            <article className="rp-panel rp-stack tight" key={b.id} id={"comercio-" + b.id}>
              <div className="rp-hello">
                <BusinessMark category={b.category} logo={b.logo} />
                <div>
                  <h2>{b.name}</h2>
                  <p className="rp-muted">{b.address}</p>
                  <OpenStatus status={b.status} />
                  <DistanceTag id={b.id} />
                </div>
                <FavoriteButton
                  kind="business"
                  id={b.id}
                  saved={b.saved}
                  name={b.name}
                />
              </div>
              {b.description && <p className="rp-muted">{b.description}</p>}
              <Photos urls={b.photos} name={b.name} />
              <Branches name={b.name} branches={b.branches} />
              <div className="rp-actions">
                <a
                  className={buttonVariants({ variant: "white", size: "md" })}
                  href={directionsLink(b)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Cómo llegar <ArrowUpRight aria-hidden="true" />
                </a>
                {b.phone && (
                  <a
                    className={buttonVariants({ variant: "white", size: "md" })}
                    href={"tel:" + b.phone.replace(/[^+0-9]/g, "")}
                  >
                    <Phone aria-hidden="true" /> Llamar
                  </a>
                )}
              </div>
            </article>
          ))}
        </NearbyList>
      ) : (
        noMatches("/driver/directory", filter)
      )}
      <SuggestBusiness />
    </div>
  );
}

function WeekList({ hours }: { hours: WeekHours }) {
  const today = todayIndex();
  return (
    <dl className="rp-week">
      {[1, 2, 3, 4, 5, 6, 0].map((day) => (
        <div key={day} className={day === today ? "today" : undefined}>
          <dt>{dayNames[day]}</dt>
          <dd>{dayLabel(hours[day])}</dd>
        </div>
      ))}
    </dl>
  );
}

export function BenefitDetailView({
  benefit: b,
  places,
  verified,
  saved,
  logo,
  photos,
  hours,
  status,
}: {
  benefit: Benefit;
  /** Main address first, then each branch. */
  places: Place[];
  verified: boolean;
  saved: boolean;
  logo: string | null;
  photos: string[];
  hours: WeekHours | null;
  status: string | null;
}) {
  return (
    <div className="rp-stack">
      <SubHeader
        back="/driver/benefits"
        backLabel="Volver a beneficios"
        title={b.rp_businesses.name}
        action={
          <FavoriteButton
            kind="benefit"
            id={b.id}
            saved={saved}
            name={b.title}
          />
        }
      />
      <section className="rp-detail-hero">
        <BusinessMark category={b.category} logo={logo} />
        <h2 className="rp-title">{b.discount_label}</h2>
        <p className="rp-muted">
          {b.title} · {b.rp_businesses.name}
        </p>
        {savingsLine(b) && <p className="rp-saving-line">{savingsLine(b)}</p>}
        <OpenStatus status={status} />
      </section>
      <BenefitCode benefitId={b.id} verified={verified} />
      {b.description && <p>{b.description}</p>}
      <Photos urls={photos} name={b.rp_businesses.name} />
      <section className="rp-panel rp-stack tight">
        <h2>Condiciones</h2>
        {b.terms && (
          <p className="rp-muted whitespace-pre-line">{b.terms}</p>
        )}
        <p className="rp-muted">
          {b.monthly_limit
            ? b.monthly_limit + " usos por conductor al mes."
            : "Sin límite mensual de usos."}
          {b.valid_until &&
            " Disponible hasta el " +
              b.valid_until.split("-").reverse().join("/") +
              "."}
        </p>
      </section>
      <section className="rp-menu">
        {hours && (
          <details>
            <summary>
              <span>Horario</span>
              <span className="rp-menu-value">
                {dayLabel(hours[todayIndex()])}
              </span>
            </summary>
            <WeekList hours={hours} />
          </details>
        )}
        {places.length > 1 && (
          <h2 className="rp-menu-title rp-menu-gap">Cómo llegar</h2>
        )}
        {places.map((place) => (
          <a
            key={place.key}
            href={directionsLink({ name: b.rp_businesses.name, ...place })}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={"Cómo llegar a " + placeName(place) + ": " + place.address}
          >
            <span>{places.length > 1 ? placeName(place) : "Cómo llegar"}</span>
            <span className="rp-menu-value">{place.address}</span>
            <ArrowUpRight size={18} aria-hidden="true" />
          </a>
        ))}
        {b.rp_businesses.phone && (
          <a href={"tel:" + b.rp_businesses.phone.replace(/[^+0-9]/g, "")}>
            <span>Llamar</span>
            <span className="rp-menu-value">{b.rp_businesses.phone}</span>
            <Phone size={18} aria-hidden="true" />
          </a>
        )}
      </section>
    </div>
  );
}

export function HistoryView({
  rows,
  total,
  now,
}: {
  rows: Redemption[];
  /** Every use's exact saving, summed by the database (Inicio's Total). */
  total: Savings;
  /** Render time, passed in so the view stays pure. */
  now: number;
}) {
  const missing = rows.filter((r) => needsPaid(r, now)).length;
  return (
    <div className="rp-stack">
      <h1>Actividad</h1>
      {rows.length ? (
        <>
          <section className="rp-stat">
            <span className="rp-muted">Ahorro registrado</span>
            <strong>{money(total.total)}</strong>
            <span className="rp-muted">
              En {total.count} {total.count === 1 ? "uso" : "usos"}.
              {missing
                ? " " +
                  (missing === 1
                    ? "Un descuento espera"
                    : missing + " descuentos esperan") +
                  " que anotes cuánto pagaste."
                : ""}
            </span>
          </section>
          <div className="rp-list">
            {rows.map((r) => (
              <UseRow key={r.id} r={r} rate={canRate(r, now)} paid={needsPaid(r, now)} />
            ))}
          </div>
          {rows.length === 500 && (
            <p className="rp-muted">Se muestran los últimos 500 usos.</p>
          )}
        </>
      ) : (
        <Empty
          title="Todavía no tienes usos"
          href="/driver/benefits"
          label="Explorar beneficios"
        >
          <p>
            Genera un código desde un beneficio y muéstralo en el comercio. Tu
            ahorro aparecerá aquí cuando lo confirmen.
          </p>
        </Empty>
      )}
    </div>
  );
}

export function AccountView({
  profile: p,
  membership,
  unread = 0,
  points = null,
  tier = null,
}: {
  profile: Profile;
  membership: string;
  unread?: number;
  points?: number | null;
  /** Seniority badge (#18); null until the first payment. */
  tier?: { label: string; next: string | null } | null;
}) {
  return (
    <div className="rp-stack">
      <h1>Cuenta</h1>
      <section className="rp-profile-card">
        <div className="rp-avatar large">{initials(p.full_name)}</div>
        <div>
          <h2>{p.full_name || "Tu cuenta"}</h2>
          <p className="rp-muted">
            {platforms[p.platform || ""] || "Conductor RidePerks"}
          </p>
          <span
            className={
              "rp-badge " + (p.status === "verified" ? "good" : "pending")
            }
          >
            {statuses[p.status]}
          </span>
          {tier && (
            <>
              <span className="rp-badge">{tier.label}</span>
              {tier.next && <p className="rp-muted rp-tier-next">{tier.next}</p>}
            </>
          )}
        </div>
      </section>
      <section className="rp-menu">
        <MenuLink href="/driver/profile/edit" label="Datos personales" />
        <MenuLink
          href="/driver/membership"
          label="Membresía"
          value={membership}
        />
        <MenuLink
          href="/driver/rewards"
          label="Recompensas"
          value={points === null ? undefined : points.toLocaleString("es-PA") + " puntos"}
        />
        <MenuLink
          href="/driver/verify"
          label="Verificación"
          value={p.status === "verified" ? "Verificada" : "Pendiente"}
        />
        <MenuLink
          href="/driver/notifications"
          label="Notificaciones"
          value={unread ? unread + (unread === 1 ? " nueva" : " nuevas") : undefined}
        />
        <MenuLink
          href="/driver/benefits?saved=1"
          label="Favoritos"
        />
      </section>
      <section>
        <h2 className="rp-menu-title">Ajustes</h2>
        <div className="rp-menu">
          <div className="rp-menu-row">
            <span>Apariencia</span>
            <ThemeSetting />
          </div>
          <MenuLink href="/driver/password" label="Contraseña" />
          <div className="rp-menu-row">
            <span>Resumen mensual por correo</span>
            <SummaryEmailToggle on={p.summary_email !== false} />
          </div>
        </div>
      </section>
      <section>
        <h2 className="rp-menu-title">Ayuda</h2>
        <div className="rp-menu">
          <MenuLink href="/driver/help" label="Ayuda y soporte" />
          <MenuLink href="/privacidad" label="Privacidad" />
          <MenuLink href="/terminos" label="Términos de uso" />
        </div>
      </section>
      <form action={logout}>
        <Button type="submit" variant="secondary" size="lg" className="w-full">
          Cerrar sesión
        </Button>
      </form>
      <Link href="/account/delete" className="rp-text-link rp-danger-link">
        <Trash2 size={16} aria-hidden="true" /> Eliminar mi cuenta
      </Link>
    </div>
  );
}
