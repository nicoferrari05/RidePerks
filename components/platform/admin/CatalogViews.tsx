import Link from "next/link";
import { ArrowLeft, ChevronRight, Plus, Search } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import {
  BusinessForm,
  BenefitForm,
  NewBusinessForm,
  BusinessActiveButton,
  BenefitActiveButton,
  RemoveButton,
  RestoreButton,
} from "./CatalogForms";
import { BusinessPinForm, TestFlagForm } from "@/components/platform/AdminForms";
import { MediaForms } from "@/components/platform/AppForms";
import { categories, dateLabel, type Benefit, type Business } from "@/lib/platform/types";
import { readBranches } from "@/lib/platform/map-area";
import type {
  BusinessRow,
  BenefitRow,
  BusinessView,
  BenefitView,
  OwnerAccount,
} from "@/lib/platform/admin-catalog";

// Admin → Comercios and Beneficios (December 10, 2026, the user's request:
// "increíblemente fácil de usar"). A clean list with search and filters;
// each business and each benefit opens its own page with everything about
// it in one place. Presentational: the pages under app/admin load the data.

const NOTICES: Record<string, string> = {
  "comercio-eliminado": "Comercio eliminado.",
  "comercio-archivado":
    "Comercio archivado. Su historial se conserva; lo encuentras en Archivados.",
  "beneficio-eliminado": "Beneficio eliminado.",
  "beneficio-archivado":
    "Beneficio archivado. Su historial se conserva; lo encuentras en Archivados.",
  restaurado:
    "Comercio restaurado en pausa. Cuando lo actives, vincula otra vez al responsable y dale un PIN nuevo.",
};

export function Notice({ code }: { code?: string }) {
  const text = code ? NOTICES[code] : undefined;
  return text ? (
    <p className="rp-success rp-admin-notice" role="status">
      {text}
    </p>
  ) : null;
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="rp-admin-back">
      <ArrowLeft size={18} aria-hidden="true" />
      {label}
    </Link>
  );
}

function StatusPill({
  archived,
  active,
  on = "Activo",
  off = "En pausa",
  quiet,
}: {
  archived?: boolean;
  active: boolean;
  on?: string;
  off?: string;
  /** In lists: say nothing when all is normal, only the exceptions. */
  quiet?: boolean;
}) {
  if (quiet && active && !archived) return null;
  return (
    <span
      className={"rp-badge " + (archived ? "" : active ? "good" : "pending")}
    >
      {archived ? "Archivado" : active ? on : off}
    </span>
  );
}

export function Filters<V extends string>({
  base,
  views,
  labels,
  counts,
  current,
  q,
}: {
  base: string;
  views: readonly V[];
  labels: Record<V, string>;
  counts: Record<V, number>;
  current: V;
  q: string;
}) {
  return (
    <nav className="rp-admin-filters" aria-label="Filtrar">
      {views.map((v) => (
        <Link
          key={v}
          href={
            base +
            (v === "all" ? "" : "&ver=" + v) +
            (q ? "&q=" + encodeURIComponent(q) : "")
          }
          aria-current={current === v ? "page" : undefined}
        >
          {labels[v]}
          <span>{counts[v]}</span>
        </Link>
      ))}
    </nav>
  );
}

export function SearchBox({
  tab,
  view,
  q,
  placeholder,
}: {
  tab: string;
  view: string;
  q: string;
  placeholder: string;
}) {
  return (
    <form className="rp-admin-search" role="search">
      <input type="hidden" name="tab" value={tab} />
      {view !== "all" && <input type="hidden" name="ver" value={view} />}
      <Search size={18} aria-hidden="true" />
      <label htmlFor="q" className="sr-only">
        {placeholder}
      </label>
      <input
        name="q"
        id="q"
        type="search"
        defaultValue={q}
        maxLength={100}
        placeholder={placeholder}
      />
    </form>
  );
}

const BUSINESS_LABELS: Record<BusinessView, string> = {
  all: "Todos",
  active: "Activos",
  paused: "En pausa",
  test: "De prueba",
  archived: "Archivados",
};

function missingFor(b: BusinessRow | Business, benefits: number) {
  const out: string[] = [];
  if (!b.address?.trim()) out.push("dirección");
  if (!b.owner_user_id) out.push("responsable");
  if (!b.pin_set_at) out.push("PIN");
  if (!benefits) out.push("beneficios");
  return out;
}

export function BusinessListView({
  list,
  counts,
  view,
  q,
  notice,
}: {
  list: BusinessRow[];
  counts: Record<BusinessView, number>;
  view: BusinessView;
  q: string;
  notice?: string;
}) {
  return (
    <section className="rp-stack tight" aria-labelledby="list-title">
      <div className="rp-admin-section-head">
        <h2 id="list-title">Comercios</h2>
        <Link
          href="/admin/businesses/new"
          className={buttonVariants({ variant: "default", size: "md" })}
        >
          <Plus size={16} aria-hidden="true" />
          Agregar comercio
        </Link>
      </div>
      <Notice code={notice} />
      <div className="rp-admin-toolbar">
        <SearchBox
          tab="businesses"
          view={view}
          q={q}
          placeholder="Buscar por nombre, dirección o responsable"
        />
        <Filters
          base="/admin/platform?tab=businesses"
          views={["all", "active", "paused", "test", "archived"]}
          labels={BUSINESS_LABELS}
          counts={counts}
          current={view}
          q={q}
        />
      </div>
      {list.length ? (
        <ul className="rp-admin-list">
          {list.map((b) => {
            const missing = b.archived_at ? [] : missingFor(b, b.benefits);
            return (
              <li key={b.id}>
                <Link href={"/admin/businesses/" + b.id}>
                  <span className="rp-admin-list-main">
                    <strong>{b.name}</strong>
                    <span>
                      {[
                        categories[b.category as keyof typeof categories] || null,
                        b.benefits
                          ? b.benefits === 1
                            ? "1 beneficio"
                            : b.benefits + " beneficios"
                          : null,
                        b.owner_name ? "Responsable: " + b.owner_name : null,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "Sin datos todavía"}
                    </span>
                    {missing.length > 0 && (
                      <span className="rp-admin-missing">
                        Falta: {missing.join(", ")}
                      </span>
                    )}
                  </span>
                  <span className="rp-admin-list-side">
                    {b.is_test && !b.archived_at && (
                      <span className="rp-badge">Prueba</span>
                    )}
                    <StatusPill archived={Boolean(b.archived_at)} active={b.is_active} quiet />
                  </span>
                  <ChevronRight className="rp-admin-chev" size={18} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="rp-empty">
          <h2>
            {q
              ? "Sin resultados"
              : view === "archived"
                ? "No hay comercios archivados"
                : "Todavía no hay comercios aquí"}
          </h2>
          <p className="rp-muted">
            {q
              ? "Prueba con otra palabra o quita el filtro."
              : view === "archived"
                ? "Cuando elimines un comercio que ya tuvo usos, se guarda aquí con su historial."
                : "Agrega el primero: solo necesitas su nombre."}
          </p>
        </div>
      )}
    </section>
  );
}

const BENEFIT_LABELS: Record<BenefitView, string> = {
  all: "Todos",
  active: "Publicados",
  paused: "En pausa",
  archived: "Archivados",
};

export function BenefitListView({
  list,
  counts,
  view,
  q,
  notice,
}: {
  list: BenefitRow[];
  counts: Record<BenefitView, number>;
  view: BenefitView;
  q: string;
  notice?: string;
}) {
  return (
    <section className="rp-stack tight" aria-labelledby="list-title">
      <div className="rp-admin-section-head">
        <h2 id="list-title">Beneficios</h2>
        <Link
          href="/admin/benefits/new"
          className={buttonVariants({ variant: "default", size: "md" })}
        >
          <Plus size={16} aria-hidden="true" />
          Agregar beneficio
        </Link>
      </div>
      <Notice code={notice} />
      <div className="rp-admin-toolbar">
        <SearchBox tab="benefits" view={view} q={q} placeholder="Buscar beneficio" />
        <Filters
          base="/admin/platform?tab=benefits"
          views={["all", "active", "paused", "archived"]}
          labels={BENEFIT_LABELS}
          counts={counts}
          current={view}
          q={q}
        />
      </div>
      {list.length ? (
        <ul className="rp-admin-list">
          {list.map((b) => (
            <li key={b.id}>
              <Link href={"/admin/benefits/" + b.id}>
                <span className="rp-admin-discount">{b.discount_label}</span>
                <span className="rp-admin-list-main">
                  <strong>{b.title}</strong>
                  <span>
                    {b.business_name}
                    {b.valid_until ? " · Hasta el " + dateLabel(b.valid_until) : ""}
                  </span>
                </span>
                <span className="rp-admin-list-side">
                  <StatusPill
                    archived={Boolean(b.archived_at)}
                    active={b.is_active}
                    on="Publicado"
                    quiet
                  />
                </span>
                <ChevronRight className="rp-admin-chev" size={18} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rp-empty">
          <h2>{q ? "Sin resultados" : "No hay beneficios aquí"}</h2>
          <p className="rp-muted">
            {q
              ? "Prueba con otra palabra o quita el filtro."
              : "Los beneficios se agregan desde la página de cada comercio o con «Agregar beneficio»."}
          </p>
        </div>
      )}
    </section>
  );
}

export function NewBusinessView() {
  return (
    <div className="rp-admin-page narrow">
      <BackLink href="/admin/platform?tab=businesses" label="Comercios" />
      <header className="rp-admin-page-head">
        <h1>Nuevo comercio</h1>
      </header>
      <div className="rp-panel">
        <NewBusinessForm />
      </div>
    </div>
  );
}

type BusinessPageData = {
  business: Business;
  benefits: (Benefit & { uses: number })[];
  archivedBenefits: number;
  uses: number;
  lastUse: string | null;
  owner: { rp_profiles: { full_name: string; phone: string | null } } | null;
  staff: number;
  accounts: OwnerAccount[];
};

export function BusinessPageView({
  data,
  media,
  notice,
  created,
}: {
  data: BusinessPageData;
  media: React.ComponentProps<typeof MediaForms>;
  notice?: string;
  created?: boolean;
}) {
  const b = data.business;
  const archived = Boolean(b.archived_at);
  const branches = readBranches(b.branches).length;
  const steps = [
    { done: Boolean(b.address?.trim()), label: "Dirección", href: "#datos", need: true },
    { done: typeof b.latitude === "number", label: "Ubicación en el mapa", href: "#datos" },
    { done: data.benefits.length > 0, label: "Beneficios", href: "#beneficios" },
    { done: Boolean(media.logo || media.photos.length), label: "Logo y fotos", href: "#fotos" },
    { done: Boolean(b.owner_user_id), label: "Responsable", href: "#responsable" },
    { done: Boolean(b.pin_set_at), label: "PIN para escanear", href: "#pin" },
  ];
  const pending = steps.filter((s) => !s.done);
  return (
    <div className="rp-admin-page">
      <BackLink href="/admin/platform?tab=businesses" label="Comercios" />
      <header className="rp-admin-page-head">
        <div>
          <h1>{b.name}</h1>
          <p className="rp-muted">
            {[
              categories[b.category as keyof typeof categories],
              data.uses
                ? (data.uses === 1 ? "1 uso" : data.uses + " usos") +
                  (data.lastUse ? ", el último el " + dateLabel(data.lastUse) : "")
                : "Sin usos todavía",
              branches ? (branches === 1 ? "1 sucursal más" : branches + " sucursales más") : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="rp-admin-page-actions">
          {b.is_test && !archived && <span className="rp-badge">Prueba</span>}
          <StatusPill archived={archived} active={b.is_active} />
          {archived ? (
            <RestoreButton id={b.id} kind="business" />
          ) : (
            <BusinessActiveButton
              id={b.id}
              active={b.is_active}
              ready={Boolean(b.address?.trim())}
            />
          )}
        </div>
      </header>

      {created && (
        <p className="rp-success rp-admin-notice" role="status">
          Comercio creado en pausa. Completa lo que tengas y actívalo cuando
          esté listo.
        </p>
      )}
      <Notice code={notice} />

      {archived ? (
        <div className="rp-panel rp-stack tight">
          <h2>Archivado el {dateLabel(b.archived_at!)}</h2>
          <p className="rp-muted">
            Nadie lo ve ni puede usarlo. Su historial ({data.uses === 1 ? "1 uso" : data.uses + " usos"})
            sigue en las estadísticas y en el ahorro de los conductores.
            Restaurarlo lo devuelve en pausa, con los beneficios que se
            archivaron con él; tendrás que vincular otra vez al responsable y
            darle un PIN nuevo.
          </p>
        </div>
      ) : (
        pending.length > 0 && (
          <section className="rp-admin-checklist" aria-label="Lo que falta">
            <h2>
              Lo que falta{" "}
              <span className="rp-muted">
                · {steps.length - pending.length} de {steps.length} listos
              </span>
            </h2>
            <ul>
              {pending.map((s) => (
                <li key={s.label}>
                  <a href={s.href}>
                    {s.label}
                    {s.need && <em>necesario para activarlo</em>}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )
      )}

      {!archived && (
        <div className="rp-admin-columns">
          <div className="rp-stack">
            <section id="datos" className="rp-panel rp-admin-section">
              <h2>Información del comercio</h2>
              <BusinessForm business={b} accounts={data.accounts} />
            </section>
            <section id="fotos" className="rp-panel rp-admin-section">
              <h2>Logo y fotos</h2>
              <MediaForms {...media} businessId={b.id} />
            </section>
          </div>
          <div className="rp-stack">
            <section id="beneficios" className="rp-panel rp-admin-section">
              <div className="rp-admin-section-head">
                <h2>Beneficios</h2>
                <Link
                  href={"/admin/benefits/new?comercio=" + b.id}
                  className={buttonVariants({ variant: "default", size: "md" })}
                >
                  <Plus size={16} aria-hidden="true" />
                  Agregar
                </Link>
              </div>
              {data.benefits.length ? (
                <ul className="rp-admin-list flat">
                  {data.benefits.map((x) => (
                    <li key={x.id}>
                      <Link href={"/admin/benefits/" + x.id}>
                        <span className="rp-admin-discount">{x.discount_label}</span>
                        <span className="rp-admin-list-main">
                          <strong>{x.title}</strong>
                          <span>
                            {x.uses ? (x.uses === 1 ? "1 uso" : x.uses + " usos") : "Sin usos"}
                          </span>
                        </span>
                        <span className="rp-admin-list-side">
                          <StatusPill active={x.is_active} on="Publicado" quiet />
                        </span>
                        <ChevronRight className="rp-admin-chev" size={18} aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rp-muted">
                  Todavía no tiene beneficios. Agrégalos tú o deja que el
                  responsable los proponga desde su portal (los revisas en
                  Revisiones).
                </p>
              )}
              {data.archivedBenefits > 0 && (
                <Link
                  className="rp-text-link"
                  href={"/admin/platform?tab=benefits&ver=archived&comercio=" + b.id}
                >
                  {data.archivedBenefits === 1
                    ? "1 beneficio archivado"
                    : data.archivedBenefits + " beneficios archivados"}
                </Link>
              )}
            </section>

            <section id="responsable" className="rp-panel rp-admin-section">
              <h2>Personas</h2>
              <dl className="rp-admin-meta wide">
                <div>
                  <dt>Responsable</dt>
                  <dd>
                    {data.owner
                      ? data.owner.rp_profiles.full_name +
                        (data.owner.rp_profiles.phone
                          ? " · " + data.owner.rp_profiles.phone
                          : "")
                      : "Sin responsable. Elígelo en Información del comercio."}
                  </dd>
                </div>
                <div>
                  <dt>Personal</dt>
                  <dd>
                    {data.staff
                      ? data.staff === 1
                        ? "1 persona invitada por el responsable"
                        : data.staff + " personas invitadas por el responsable"
                      : "Nadie más. El responsable invita a su personal desde su portal."}
                  </dd>
                </div>
              </dl>
            </section>

            <section id="pin" className="rp-panel rp-admin-section">
              <BusinessPinForm id={b.id} name={b.name} pinSetAt={b.pin_set_at || null} />
            </section>

            <section className="rp-panel rp-admin-section">
              <h2>Comercio de prueba</h2>
              <p className="rp-muted">
                {b.is_test
                  ? "Solo lo ven las cuentas marcadas como probadoras y no cuenta en el resumen mensual."
                  : "Márcalo como prueba para que solo lo vean las cuentas probadoras."}
              </p>
              <TestFlagForm id={b.id} kind="business" on={Boolean(b.is_test)} />
            </section>

            <section className="rp-panel rp-admin-section rp-admin-danger">
              <h2>{data.uses ? "Archivar comercio" : "Eliminar comercio"}</h2>
              <p className="rp-muted">
                {data.uses
                  ? "Ya tiene usos, así que se archiva con su historial en lugar de borrarse."
                  : "Nunca se usó: se borra por completo, con sus beneficios."}
              </p>
              <RemoveButton
                id={b.id}
                kind="business"
                name={b.name}
                uses={data.uses}
                benefits={data.benefits.length}
              />
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

export function NewBenefitView({
  businesses,
  defaults,
  business,
}: {
  businesses: Pick<Business, "id" | "name" | "category">[];
  defaults?: Partial<Benefit>;
  /** Came from this business's page. */
  business?: Pick<Business, "id" | "name">;
}) {
  return (
    <div className="rp-admin-page narrow">
      <BackLink
        href={business ? "/admin/businesses/" + business.id + "#beneficios" : "/admin/platform?tab=benefits"}
        label={business ? business.name : "Beneficios"}
      />
      <header className="rp-admin-page-head">
        <div>
          <h1>{defaults?.title ? "Copia de beneficio" : "Nuevo beneficio"}</h1>
          {defaults?.title && (
            <p className="rp-muted">
              Copiamos «{defaults.title}». Cambia lo necesario y créalo.
            </p>
          )}
        </div>
      </header>
      <div className="rp-panel">
        {businesses.length ? (
          <BenefitForm
            businesses={businesses}
            defaults={defaults}
            lockedBusiness={business?.id}
          />
        ) : (
          <p className="rp-muted">
            Primero agrega un comercio: cada beneficio pertenece a uno.
          </p>
        )}
      </div>
    </div>
  );
}

export function BenefitPageView({
  benefit: b,
  business,
  businesses,
  uses,
  lastUse,
  restored,
}: {
  benefit: Benefit;
  business: { id: string; name: string; archived_at: string | null; is_active: boolean } | null;
  businesses: Pick<Business, "id" | "name" | "category">[];
  uses: number;
  lastUse: string | null;
  restored?: boolean;
}) {
  const archived = Boolean(b.archived_at);
  return (
    <div className="rp-admin-page narrow">
      <BackLink
        href={business ? "/admin/businesses/" + business.id + "#beneficios" : "/admin/platform?tab=benefits"}
        label={business?.name || "Beneficios"}
      />
      <header className="rp-admin-page-head">
        <div>
          <h1>{b.title}</h1>
          <p className="rp-muted">
            {[
              b.discount_label,
              uses
                ? (uses === 1 ? "1 uso" : uses + " usos") +
                  (lastUse ? ", el último el " + dateLabel(lastUse) : "")
                : "Sin usos todavía",
            ].join(" · ")}
          </p>
        </div>
        <div className="rp-admin-page-actions">
          <StatusPill archived={archived} active={b.is_active} on="Publicado" />
          {archived ? (
            <RestoreButton id={b.id} kind="benefit" />
          ) : (
            <BenefitActiveButton id={b.id} active={b.is_active} />
          )}
        </div>
      </header>
      {restored && (
        <p className="rp-success rp-admin-notice" role="status">
          Restaurado en pausa. Publícalo cuando quieras.
        </p>
      )}
      {!archived && business && !business.is_active && (
        <p className="rp-admin-warning">
          Su comercio está en pausa: aunque el beneficio esté publicado, los
          conductores no lo ven hasta que actives el comercio.
        </p>
      )}
      {b.admin_paused && !b.is_active && !archived && (
        <p className="rp-muted">
          Pausado por RidePerks: el comercio no puede volver a publicarlo por
          su cuenta.
        </p>
      )}
      {archived ? (
        <div className="rp-panel rp-stack tight">
          <h2>Archivado el {dateLabel(b.archived_at!)}</h2>
          <p className="rp-muted">
            Los conductores ya no lo ven. Su historial sigue en las
            estadísticas y en el ahorro de los conductores.
            {business?.archived_at
              ? " Su comercio también está archivado: restaura el comercio para recuperarlo."
              : " Restaurarlo lo devuelve en pausa."}
          </p>
        </div>
      ) : (
        <>
          <section className="rp-panel rp-admin-section">
            <BenefitForm businesses={businesses} benefit={b} />
          </section>
          <section className="rp-panel rp-admin-section rp-admin-row-actions">
            <div>
              <h2>Duplicar</h2>
              <p className="rp-muted">
                Crea uno parecido sin volver a escribir todo.
              </p>
            </div>
            <Link
              href={"/admin/benefits/new?desde=" + b.id}
              className={buttonVariants({ variant: "secondary", size: "md" })}
            >
              Duplicar beneficio
            </Link>
          </section>
          <section className="rp-panel rp-admin-section rp-admin-danger rp-admin-row-actions">
            <div>
              <h2>{uses ? "Archivar beneficio" : "Eliminar beneficio"}</h2>
              <p className="rp-muted">
                {uses
                  ? "Ya tiene usos, así que se archiva con su historial."
                  : "Nunca se usó: se borra por completo."}
              </p>
            </div>
            <RemoveButton
              id={b.id}
              kind="benefit"
              name={b.title}
              uses={uses}
              back={business ? "business" : undefined}
            />
          </section>
        </>
      )}
    </div>
  );
}
