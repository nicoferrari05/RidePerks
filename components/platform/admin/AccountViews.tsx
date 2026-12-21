import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import {
  DriverStatusForm,
  TestFlagForm,
} from "@/components/platform/AdminForms";
import { chatLink, firstName } from "@/lib/platform/admin-text";
import { closeProfile } from "@/lib/platform/admin-actions";
import { NoteButton } from "./Dialogs";
import { BackLink, ListHead } from "./ListHead";
import { Filters, Pager, SearchBox } from "./Lists";
import {
  dateLabel,
  money,
  platforms,
  statuses,
  type Profile,
} from "@/lib/platform/types";
import type { AccountView } from "@/lib/platform/admin-accounts";

// Admin → Cuentas (December 10, 2026): a quiet list (name, contact, one
// status) and one page per account with its actions, instead of four
// buttons on every card.

const LABELS: Record<AccountView, string> = {
  all: "Todas",
  pending: "Por verificar",
  verified: "Verificados",
  suspended: "Suspendidas",
  business: "Comercios",
  closed: "Cerradas",
};

function accountStatus(p: Profile): { label: string; tone: string } {
  if (p.closed_at) return { label: "Eliminada", tone: "" };
  if (p.status === "suspended") return { label: "Suspendida", tone: "pending" };
  if (p.role === "business") return { label: "Comercio", tone: "" };
  if (p.status === "verified") return { label: "Verificado", tone: "good" };
  return { label: statuses[p.status] || p.status, tone: "pending" };
}

export function AccountListView({
  list,
  counts,
  view,
  q,
  page,
  total,
}: {
  list: Profile[];
  counts: Record<AccountView, number>;
  view: AccountView;
  q: string;
  page: number;
  total: number;
}) {
  return (
    <section className="rp-stack tight">
      <ListHead title="Cuentas" />
      <div className="rp-admin-toolbar">
        <SearchBox
          base="/admin/accounts"
          view={view === "all" ? undefined : view}
          q={q}
          placeholder="Buscar por nombre o teléfono"
        />
        <Filters
          base="/admin/accounts"
          views={[
            "all",
            "pending",
            "verified",
            "suspended",
            "business",
            "closed",
          ]}
          labels={LABELS}
          counts={counts}
          current={view}
          q={q}
        />
      </div>
      {list.length ? (
        <ul className="rp-admin-list">
          {list.map((p) => {
            const s = accountStatus(p);
            return (
              <li key={p.id}>
                <Link href={"/admin/accounts/" + p.id}>
                  <span className="rp-admin-list-main">
                    <strong>
                      {p.closed_at
                        ? "Cuenta eliminada"
                        : p.full_name || "Cuenta sin nombre"}
                    </strong>
                    <span>
                      {[
                        p.phone,
                        p.role === "driver" && p.platform
                          ? platforms[p.platform] || p.platform
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <span className="rp-admin-list-side">
                    {p.is_tester && <span className="rp-badge">Probador</span>}
                    {/* Being verified is the normal case: only the rest says so. */}
                    {s.tone !== "good" && (
                      <span className={"rp-badge " + s.tone}>{s.label}</span>
                    )}
                  </span>
                  <ChevronRight
                    className="rp-admin-chev"
                    size={18}
                    aria-hidden="true"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="rp-empty">
          <h2>{q ? "Sin resultados" : "No hay cuentas aquí"}</h2>
          <p className="rp-muted">
            {q
              ? "Prueba con otro nombre, el teléfono o pega el ID completo."
              : "Cuando alguien se registre, aparecerá aquí."}
          </p>
        </div>
      )}
      <Pager
        base="/admin/accounts"
        view={view === "all" ? undefined : view}
        q={q}
        page={page}
        size={50}
        total={total}
      />
    </section>
  );
}

type AccountPageData = {
  profile: Profile;
  email: string | null;
  lastSignIn: string | null;
  access: {
    status?: string;
    lifetime?: boolean;
    valid_until?: string | null;
  } | null;
  paidUntil: string | null;
  uses: number;
  saved: number;
  payments: number;
  businesses: { id: string; name: string; role: string }[];
  verification: {
    status: string;
    created_at: string;
    admin_notes: string | null;
  } | null;
};

export function AccountPageView({
  data,
  now,
}: {
  data: AccountPageData;
  now: number;
}) {
  const p = data.profile;
  const s = accountStatus(p);
  const driver = p.role === "driver";
  const chat = chatLink(
    p.phone,
    "Hola " + firstName(p.full_name) + ", te escribimos de RidePerks.",
  );
  const until = data.access?.valid_until
    ? new Date(data.access.valid_until).getTime()
    : 0;
  const blocked =
    data.access?.status === "suspended" || data.access?.status === "cancelled";
  const accessLine = !driver
    ? null
    : blocked
      ? "Acceso bloqueado"
      : data.access?.lifetime
        ? "Acceso de por vida"
        : until > now
          ? "Acceso hasta el " + dateLabel(data.access!.valid_until!)
          : "Sin membresía activa";
  return (
    <div className="rp-admin-page narrow">
      <BackLink href="/admin/accounts" label="Cuentas" />
      <header className="rp-admin-page-head">
        <div>
          <h1>
            {p.closed_at
              ? "Cuenta eliminada"
              : p.full_name || "Cuenta sin nombre"}
          </h1>
          <p className="rp-muted">
            {driver ? "Conductor" : "Cuenta de comercio"} · desde el{" "}
            {dateLabel(p.created_at)}
          </p>
        </div>
        <div className="rp-admin-page-actions">
          {p.is_tester && <span className="rp-badge">Probador</span>}
          <span className={"rp-badge " + s.tone}>{s.label}</span>
        </div>
      </header>

      {/* A deleted account shows nothing about the person (December 17,
          2026): only that it was deleted. Its uses and payments still
          count, without a name, in the businesses' stats and the books. */}
      {p.closed_at ? (
        <section className="rp-panel rp-admin-section">
          <p>
            Eliminada el {dateLabel(p.closed_at)}. Se borraron el correo, el
            nombre, el teléfono, las capturas y los mensajes. Sus usos y pagos
            se conservan sin nombre.
          </p>
          <dl className="rp-admin-meta wide">
            <div>
              <dt>ID</dt>
              <dd className="rp-admin-id">{p.id}</dd>
            </div>
          </dl>
        </section>
      ) : (
        <>
          <section className="rp-panel rp-admin-section">
            <h2>Contacto</h2>
            <dl className="rp-admin-meta wide">
              <div>
                <dt>Correo</dt>
                <dd>
                  {data.email ? (
                    <a className="rp-text-link" href={"mailto:" + data.email}>
                      {data.email}
                    </a>
                  ) : (
                    "Sin correo"
                  )}
                </dd>
              </div>
              <div>
                <dt>Teléfono</dt>
                <dd>
                  {p.phone || "Sin teléfono"}
                  {chat && (
                    <>
                      {" · "}
                      <a
                        className="rp-text-link"
                        href={chat}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        WhatsApp
                      </a>
                    </>
                  )}
                </dd>
              </div>
              {driver && (
                <div>
                  <dt>Plataforma</dt>
                  <dd>
                    {p.platform
                      ? platforms[p.platform] || p.platform
                      : "Sin indicar"}
                  </dd>
                </div>
              )}
              <div>
                <dt>Último acceso</dt>
                <dd>
                  {data.lastSignIn ? dateLabel(data.lastSignIn) : "Nunca"}
                </dd>
              </div>
              <div>
                <dt>ID</dt>
                <dd className="rp-admin-id">{p.id}</dd>
              </div>
            </dl>
          </section>

          {driver ? (
            <section className="rp-panel rp-admin-section">
              <div className="rp-admin-section-head">
                <h2>Membresía y uso</h2>
              </div>
              <dl className="rp-admin-meta wide">
                <div>
                  <dt>Acceso</dt>
                  <dd>{accessLine}</dd>
                </div>
                <div>
                  <dt>Pagó hasta</dt>
                  <dd>
                    {data.paidUntil
                      ? dateLabel(data.paidUntil)
                      : "Nunca ha pagado"}
                    {data.payments > 0 &&
                      " · " +
                        (data.payments === 1
                          ? "1 pago"
                          : data.payments + " pagos")}
                  </dd>
                </div>
                <div>
                  <dt>Usos</dt>
                  <dd>
                    {data.uses
                      ? (data.uses === 1
                          ? "1 beneficio"
                          : data.uses + " beneficios") +
                        " · ahorró " +
                        money(data.saved)
                      : "Todavía no ha usado beneficios"}
                  </dd>
                </div>
                <div>
                  <dt>Verificación</dt>
                  <dd>
                    {p.status === "verified"
                      ? "Verificado"
                      : data.verification?.status === "pending"
                        ? "Captura enviada el " +
                          dateLabel(data.verification.created_at) +
                          ", por revisar"
                        : data.verification?.status === "rejected"
                          ? "Se le pidió corregir: " +
                            (data.verification.admin_notes || "sin nota")
                          : "No ha enviado su captura"}
                    {data.verification?.status === "pending" && (
                      <>
                        {" · "}
                        <Link
                          className="rp-text-link"
                          href="/admin/verifications"
                        >
                          Revisar
                        </Link>
                      </>
                    )}
                  </dd>
                </div>
              </dl>
              {!p.closed_at && (
                <Link
                  href={"/admin/access?driver=" + p.id}
                  className={
                    buttonVariants({ variant: "default", size: "md" }) +
                    " self-start"
                  }
                >
                  Administrar membresía y acceso
                </Link>
              )}
            </section>
          ) : (
            <section className="rp-panel rp-admin-section">
              <h2>Comercios</h2>
              {data.businesses.length ? (
                <ul className="rp-admin-list flat">
                  {data.businesses.map((b) => (
                    <li key={b.id + b.role}>
                      <Link href={"/admin/businesses/" + b.id}>
                        <span className="rp-admin-list-main">
                          <strong>{b.name}</strong>
                          <span>{b.role}</span>
                        </span>
                        <span className="rp-admin-list-side"></span>
                        <ChevronRight
                          className="rp-admin-chev"
                          size={18}
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rp-muted">
                  No está vinculada a ningún comercio. Para hacerla responsable,
                  abre el comercio y elígela en «Cuenta del responsable».
                </p>
              )}
            </section>
          )}
        </>
      )}

      {!p.closed_at && (
        <section className="rp-panel rp-admin-section">
          <h2>Acciones</h2>
          <div className="rp-admin-action-rows">
            {driver && (
              <div>
                <p>
                  <strong>
                    {p.status === "suspended"
                      ? "Reactivar la cuenta"
                      : "Suspender la cuenta"}
                  </strong>
                  <span className="rp-muted">
                    {p.status === "suspended"
                      ? "Vuelve a «Por verificar» para que la revises."
                      : "No podrá generar códigos hasta que la reactives."}
                  </span>
                </p>
                <DriverStatusForm
                  id={p.id}
                  suspended={p.status === "suspended"}
                />
              </div>
            )}
            {driver && (
              <div>
                <p>
                  <strong>Comercios de prueba</strong>
                  <span className="rp-muted">
                    {p.is_tester
                      ? "Ve los comercios marcados como prueba (equipo y cuentas de revisión)."
                      : "Para el equipo y las cuentas de revisión de las tiendas."}
                  </span>
                </p>
                <TestFlagForm
                  id={p.id}
                  kind="tester"
                  on={Boolean(p.is_tester)}
                />
              </div>
            )}
            <div>
              <p>
                <strong>Eliminar la cuenta</strong>
                <span className="rp-muted">
                  Borra su correo y sus datos personales. Los usos y pagos se
                  conservan sin nombre.
                </span>
              </p>
              <NoteButton
                action={closeProfile}
                fields={{ id: p.id }}
                label="Eliminar cuenta"
                title={"¿Eliminar la cuenta de " + (p.full_name || "esta persona") + "?"}
                text="Ya no podrá entrar y se borran su correo, su nombre, su teléfono y sus capturas. No se puede deshacer."
                name="reason"
                field="Motivo"
                presets={[
                  { label: "La persona lo pidió", text: "La persona pidió eliminar su cuenta." },
                  { label: "Cuenta de prueba", text: "Cuenta de prueba." },
                  { label: "Cuenta repetida", text: "Cuenta repetida." },
                ]}
                confirm="Eliminar"
                danger
                look={{ variant: "secondary", size: "md", className: "rp-admin-danger-button" }}
              />
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
