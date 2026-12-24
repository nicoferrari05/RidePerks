import { WHATSAPP_DISPLAY, whatsappLink } from "@/lib/contact";
import BusinessScanner from "@/components/platform/BusinessScanner";
import BusinessMetrics, {
  type BusinessStats,
  type FeedbackSummary,
} from "@/components/platform/BusinessMetrics";
import { MerchantInfo } from "@/components/platform/MerchantForms";
import { JoinAsStaff, StaffInvite, RemoveStaff } from "@/components/platform/StaffForms";
import SupportForm from "@/components/platform/SupportForm";
import { ThemeSetting } from "@/components/platform/theme";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { Empty, MenuLink } from "@/components/platform/ui";
import { HoursForm, MediaForms } from "@/components/platform/AppForms";
import { NotificationBell } from "@/components/platform/notifications";
import { readHours } from "@/lib/platform/hours";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/platform/auth-actions";
import { selectBusiness } from "@/lib/platform/business-actions";
import {
  dateTimeLabel,
  initials,
  type Business,
  type Profile,
} from "@/lib/platform/types";

// Presentational screens of the business portal. Pages fetch, these render.

export function ScanView({
  business,
  profile,
  unread = 0,
}: {
  business: Pick<Business, "name" | "address"> | null;
  profile: Pick<Profile, "full_name" | "phone" | "status">;
  unread?: number;
}) {
  if (!business)
    return (
      <div className="rp-stack">
        <h1>Tu comercio</h1>
        <Empty
          title={
            profile.status === "suspended"
              ? "Tu cuenta está suspendida"
              : "Falta vincular tu comercio"
          }
        >
          <p>
            {profile.status === "suspended"
              ? "Escríbenos para revisar tu cuenta."
              : "Si eres el responsable, RidePerks vinculará tu comercio a esta cuenta. Cuando lo haga, podrás validar beneficios aquí."}
          </p>
          <p className="mt-3">
            {profile.full_name} · {profile.phone}
          </p>
        </Empty>
        {profile.status !== "suspended" && <JoinAsStaff />}
      </div>
    );
  return (
    <div className="rp-stack">
      <div className="rp-heading">
        <div>
          <h1>{business.name}</h1>
          <p className="rp-muted">{business.address}</p>
        </div>
        <NotificationBell href="/business/notifications" unread={unread} />
      </div>
      <BusinessScanner />
    </div>
  );
}

export function ActivityView({
  stats,
  period,
  recent,
  feedback,
}: {
  stats: BusinessStats;
  period: string;
  feedback?: FeedbackSummary;
  recent: {
    id: string;
    benefit_title: string;
    redeemed_at: string;
    redeemed_via?: string;
  }[];
}) {
  return (
    <div className="rp-stack">
      <h1>Actividad</h1>
      <BusinessMetrics data={stats} period={period} feedback={feedback} />
      <section>
        <div className="rp-section-head">
          <h2>Últimos usos</h2>
        </div>
        {recent.length ? (
          <div className="rp-list">
            {recent.map((r) => (
              <div className="rp-list-row" key={r.id}>
                <div>
                  <h3>{r.benefit_title}</h3>
                  <p>{dateTimeLabel(r.redeemed_at)}</p>
                </div>
                <span className="rp-badge good">
                  {r.redeemed_via === "pin" ? "Con PIN" : "Confirmado"}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <Empty title="Sin usos todavía">
            <p>Cuando confirmes un beneficio, aparecerá aquí.</p>
          </Empty>
        )}
      </section>
    </div>
  );
}

export function BusinessAccountView({
  profile,
  business,
  isOwner,
  businesses,
  owners,
  staff,
  pendingChange,
  media,
  unread = 0,
}: {
  profile: Pick<Profile, "full_name">;
  business: Business | null;
  isOwner: boolean;
  businesses: { id: string; name: string }[];
  /** Everyone who runs it, this person included. */
  owners: { user_id: string; full_name: string }[];
  staff: { user_id: string; full_name: string }[];
  pendingChange: boolean;
  /** Public URLs of the logo and photos, for the owner's editor. */
  media?: React.ComponentProps<typeof MediaForms>;
  unread?: number;
}) {
  return (
    <div className="rp-stack">
      <h1>Cuenta</h1>
      <section className="rp-profile-card">
        <div className="rp-avatar large">
          {initials(business?.name || profile.full_name)}
        </div>
        <div>
          <h2>{business?.name || profile.full_name}</h2>
          <p className="rp-muted">{profile.full_name}</p>
          {business && (
            <span className="rp-badge">
              {isOwner ? "Administrador" : "Personal"}
            </span>
          )}
        </div>
      </section>
      {businesses.length > 1 && (
        <form action={selectBusiness} className="rp-form">
          <div className="rp-field">
            <label htmlFor="business_id">Comercio</label>
            <select
              name="business_id"
              id="business_id"
              defaultValue={business?.id}
            >
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" variant="secondary" size="lg">
            Cambiar de comercio
          </Button>
        </form>
      )}
      {business && isOwner && (
        <section className="rp-menu">
          <details>
            <summary>Información del comercio</summary>
            <MerchantInfo business={business} pendingChange={pendingChange} />
          </details>
          <details>
            <summary>Horario</summary>
            <HoursForm hours={readHours(business.hours)} />
          </details>
          <details>
            <summary>Logo y fotos</summary>
            <MediaForms
              logo={media?.logo || null}
              photos={media?.photos || []}
            />
          </details>
          <details>
            <summary>Personal autorizado</summary>
            <div className="rp-stack tight">
              {owners.length > 1 && (
                <p className="rp-muted">
                  Responsables: {owners.map((o) => o.full_name || "Sin nombre").join(", ")}.
                </p>
              )}
              <StaffInvite />
              {staff.length > 0 && (
                <div className="rp-list">
                  {staff.map((member) => (
                    <div className="rp-list-row" key={member.user_id}>
                      <span>{member.full_name || "Personal"}</span>
                      <RemoveStaff id={member.user_id} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </details>
        </section>
      )}
      <section>
        <h2 className="rp-menu-title">Ajustes</h2>
        <div className="rp-menu">
          <div className="rp-menu-row">
            <span>Apariencia</span>
            <ThemeSetting />
          </div>
          <MenuLink href="/account/password" label="Contraseña" />
          <MenuLink
            href="/business/notifications"
            label="Notificaciones"
            value={
              unread
                ? unread + (unread === 1 ? " nueva" : " nuevas")
                : undefined
            }
          />
        </div>
      </section>
      <section>
        <h2 className="rp-menu-title">Ayuda</h2>
        <div className="rp-menu">
          <a href={whatsappLink("Hola RidePerks, necesito ayuda con mi comercio.")} target="_blank" rel="noopener noreferrer">
            <span>WhatsApp</span>
            <span className="rp-menu-value">{WHATSAPP_DISPLAY}</span>
          </a>
          <details>
            <summary>Escríbenos</summary>
            <SupportForm audience="business" />
          </details>
          <MenuLink href="/privacidad" label="Privacidad" />
          <MenuLink href="/terminos" label="Términos de uso" />
        </div>
      </section>
      <form action={logout}>
        <input type="hidden" name="audience" value="business" />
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
