import Link from "next/link";
import { ResolveSupport } from "@/components/platform/SupportForm";
import { Empty } from "@/components/platform/ui";
import { ReviewForm } from "@/components/platform/AdminForms";
import { type Profile, dateLabel } from "@/lib/platform/types";
import { buttonVariants } from "@/components/ui/button-variants";
import { BusinessListView, BenefitListView } from "./CatalogViews";
import { AccountListView } from "./AccountViews";
import type { AccountView } from "@/lib/platform/admin-accounts";
import type {
  BusinessRow,
  BenefitRow,
  BusinessView,
  BenefitView,
} from "@/lib/platform/admin-catalog";

// Admin → Plataforma. Presentational: app/admin/platform/page.tsx loads the
// data. The tiles at the top are the navigation and show what needs work.
// Every list is a grid of cards (three columns on a wide screen, December 9,
// 2026, the user's request) with its actions inside the card, at the bottom,
// so a row of cards lines up and nothing hides behind an "Acciones" fold.

export const PLATFORM_TABS = [
  "verifications",
  "support",
  "drivers",
  "businesses",
  "benefits",
] as const;
export type PlatformTab = (typeof PLATFORM_TABS)[number];

const TAB_META: Record<
  PlatformTab,
  { label: string; hint: string; attention?: boolean }
> = {
  verifications: { label: "Verificaciones", hint: "por revisar", attention: true },
  support: { label: "Ayuda", hint: "abiertas", attention: true },
  drivers: { label: "Cuentas", hint: "registradas" },
  businesses: { label: "Comercios", hint: "registrados" },
  benefits: { label: "Beneficios", hint: "en total" },
};

export type VerificationRow = {
  id: string;
  name: string;
  phone: string | null;
  platform: string;
  created_at: string;
  url?: string;
};
export type SupportRow = {
  id: string;
  topic: string;
  message: string;
  driver_id: string;
  created_at: string;
  contact?: { full_name: string; phone: string | null };
};
/** Comercios or Beneficios: the list, its filter counts and the notice. */
export type CatalogData =
  | {
      kind: "businesses";
      view: BusinessView;
      list: BusinessRow[];
      counts: Record<BusinessView, number>;
      notice?: string;
    }
  | {
      kind: "benefits";
      view: BenefitView;
      list: BenefitRow[];
      counts: Record<BenefitView, number>;
      notice?: string;
    };

const TOPICS: Record<string, string> = {
  benefit: "Beneficio",
  account: "Cuenta",
  privacy: "Datos personales",
  delete: "Solicitud de eliminación",
  suggest: "Comercio pedido",
};

function whatsapp(phone: string | null | undefined, text: string) {
  return phone
    ? "https://wa.me/" +
        phone.replace(/\D/g, "") +
        "?text=" +
        encodeURIComponent(text)
    : null;
}

export function AdminPlatformView({
  tab,
  counts,
  page,
  total,
  search,
  support = [],
  verifications = [],
  catalog,
  accounts,
}: {
  tab: PlatformTab;
  counts: Record<PlatformTab, number>;
  page: number;
  /** Rows in the current tab (for paging). */
  total: number;
  search: string;
  support?: SupportRow[];
  verifications?: VerificationRow[];
  catalog?: CatalogData;
  accounts?: {
    view: AccountView;
    list: Profile[];
    counts: Record<AccountView, number>;
    total: number;
  };
}) {
  const meta = TAB_META[tab];
  const empty =
    (tab === "support" && !support.length) ||
    (tab === "verifications" && !verifications.length);
  return (
    <>
      <header className="rp-admin-head">
        <h1>Plataforma</h1>
        <p className="rp-muted">
          Lo pendiente primero. Toca un recuadro para ver su lista.
        </p>
      </header>

      <nav className="rp-admin-tiles" aria-label="Secciones de la plataforma">
        {PLATFORM_TABS.map((t) => {
          const m = TAB_META[t];
          const alert = m.attention && counts[t] > 0;
          return (
            <Link
              key={t}
              href={"/admin/platform?tab=" + t}
              aria-current={tab === t ? "page" : undefined}
              data-alert={alert ? "" : undefined}
              className="rp-admin-tile"
            >
              <span className="rp-admin-tile-label">
                {alert && <i aria-hidden="true" />}
                {m.label}
              </span>
              <strong>{counts[t]}</strong>
              <span className="rp-admin-tile-hint">{m.hint}</span>
            </Link>
          );
        })}
      </nav>

      {catalog?.kind === "businesses" && (
        <BusinessListView
          list={catalog.list}
          counts={catalog.counts}
          view={catalog.view}
          q={search}
          notice={catalog.notice}
        />
      )}
      {catalog?.kind === "benefits" && (
        <BenefitListView
          list={catalog.list}
          counts={catalog.counts}
          view={catalog.view}
          q={search}
          notice={catalog.notice}
        />
      )}

      {accounts && (
        <AccountListView
          list={accounts.list}
          counts={accounts.counts}
          view={accounts.view}
          q={search}
          page={page}
          total={accounts.total}
        />
      )}

      {!catalog && !accounts && (
        <section className="rp-stack tight" aria-labelledby="list-title">
          <div className="rp-admin-section-head">
            <h2 id="list-title">
              {meta.label}
              <span className="rp-muted"> · {total}</span>
            </h2>
          </div>

          {tab === "verifications" && (
            <details className="rp-admin-help">
              <summary>
                Cómo revisar una verificación
              </summary>
              <ol className="rp-steps">
                <li>
                  Abre la captura y comprueba que corresponde al perfil de una
                  app de conductores.
                </li>
                <li>
                  Compara el nombre y la plataforma con la cuenta registrada.
                </li>
                <li>
                  Aprueba la solicitud o pide una corrección con un mensaje
                  claro.
                </li>
              </ol>
              <p className="rp-muted">
                Subir una imagen no aprueba la cuenta. Solo después de tu
                aprobación podrá generar códigos de beneficio.
              </p>
            </details>
          )}

          {empty && (
            <Empty
              title={
                tab === "verifications"
                  ? "Sin verificaciones pendientes"
                  : tab === "support"
                    ? "Sin solicitudes de ayuda abiertas"
                    : search
                      ? "Sin resultados"
                      : "Todavía no hay registros"
              }
            >
              <p>
                {tab === "verifications"
                  ? "Las nuevas solicitudes de conductores aparecerán aquí."
                  : tab === "support"
                    ? "Las solicitudes nuevas aparecerán aquí."
                    : search
                      ? "Prueba con otro nombre o pega el ID completo."
                      : "Agrega la información confirmada para publicarla en la plataforma."}
              </p>
            </Empty>
          )}

          {tab === "verifications" && verifications.length > 0 && (
            <div className="rp-admin-cards">
            {verifications.map((v) => {
              const chat = whatsapp(
                v.phone,
                "Hola " +
                  v.name.split(" ")[0] +
                  ", te escribimos de RidePerks sobre la verificación de tu cuenta.",
              );
              return (
                <article className="rp-admin-card" key={v.id}>
                  <div className="rp-admin-card-head">
                    <div>
                      <h3>{v.name}</h3>
                      <p>
                        {v.platform} · Enviada el {dateLabel(v.created_at)}
                      </p>
                    </div>
                    <span className="rp-badge pending">Por revisar</span>
                  </div>
                  {v.url ? (
                    <a
                      href={v.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rp-admin-shot"
                      aria-label={"Abrir la captura de " + v.name + " (enlace válido 5 min)"}
                    >
                      {/* Private signed URL: never through the public image optimizer. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={v.url} alt={"Captura del perfil de " + v.name} />
                      <span>Abrir imagen ↗</span>
                    </a>
                  ) : (
                    <p className="rp-error">
                      No pudimos abrir la imagen. Recarga la página antes de
                      revisar.
                    </p>
                  )}
                  <div className="rp-admin-card-actions">
                    {chat && (
                      <a
                        className="rp-text-link"
                        href={chat}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Contactar por WhatsApp ↗
                      </a>
                    )}
                    {v.url && <ReviewForm id={v.id} />}
                  </div>
                </article>
              );
            })}
            </div>
          )}

          {tab === "support" && support.length > 0 && (
            <div className="rp-admin-cards">
            {support.map((r) => {
              const chat = whatsapp(
                r.contact?.phone,
                "Hola " +
                  (r.contact?.full_name.split(" ")[0] || "") +
                  ", te escribimos de RidePerks sobre tu solicitud de ayuda.",
              );
              return (
                <article className="rp-admin-card" key={r.id}>
                  <div className="rp-admin-card-head">
                    <div>
                      <h3>{r.contact?.full_name || "Cuenta sin nombre"}</h3>
                      <p>
                        {r.contact?.phone ? r.contact.phone + " · " : ""}
                        {dateLabel(r.created_at)}
                      </p>
                    </div>
                    <span className="rp-badge">
                      {TOPICS[r.topic] || r.topic}
                    </span>
                  </div>
                  <p className="rp-admin-message">{r.message}</p>
                  <div className="rp-admin-card-actions">
                    <div className="rp-admin-links">
                      {chat && (
                        <a
                          className="rp-text-link"
                          href={chat}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Escribir por WhatsApp ↗
                        </a>
                      )}
                      <Link
                        className="rp-text-link"
                        href={"/admin/platform?tab=drivers&q=" + r.driver_id}
                      >
                        Ver cuenta
                      </Link>
                    </div>
                    <p className="rp-muted">
                      Resolver esta solicitud no elimina datos automáticamente.
                    </p>
                    <ResolveSupport id={r.id} />
                  </div>
                </article>
              );
            })}
            </div>
          )}

          {(page > 0 || total > (page + 1) * 50) && (
            <div className="rp-actions">
              {page > 0 && (
                <Link
                  className={buttonVariants({ variant: "secondary", size: "md" })}
                  href={
                    "/admin/platform?tab=" +
                    tab +
                    "&page=" +
                    (page - 1) +
                    (search ? "&q=" + encodeURIComponent(search) : "")
                  }
                >
                  Anterior
                </Link>
              )}
              {total > (page + 1) * 50 && (
                <Link
                  className={buttonVariants({ variant: "secondary", size: "md" })}
                  href={
                    "/admin/platform?tab=" +
                    tab +
                    "&page=" +
                    (page + 1) +
                    (search ? "&q=" + encodeURIComponent(search) : "")
                  }
                >
                  Siguiente
                </Link>
              )}
            </div>
          )}
        </section>
      )}
    </>
  );
}
