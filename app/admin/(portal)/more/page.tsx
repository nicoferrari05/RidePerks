import { requireAdmin, catalogLive } from "@/lib/platform/data";
import { adminIdentity } from "@/lib/platform/admin-identity";
import { AdminLogout } from "@/components/platform/AdminNav";
import { AdminIdentity } from "@/components/platform/AccessForms";
import { CatalogToggle } from "@/components/platform/AdminForms";
import { ThemeSetting } from "@/components/platform/theme";
import { MenuLink } from "@/components/platform/ui";

export const metadata = {
  title: "Ajustes · RidePerks Admin",
  robots: { index: false, follow: false },
};

// On a phone, the sections that aren't tabs and the settings; on a computer
// the side menu already has the first part.
export default async function Page() {
  await requireAdmin();
  const [live, identity] = await Promise.all([catalogLive(), adminIdentity()]);
  return (
    <div className="rp-stack rp-admin-settings">
      <header className="rp-admin-title">
        <h1>
          <span className="phone-only">Más</span>
          <span className="desk-only">Ajustes</span>
        </h1>
      </header>
      <nav className="rp-menu phone-only" aria-label="Más secciones">
        <MenuLink href="/admin/access" label="Membresías" />
        <MenuLink href="/admin/metrics" label="Métricas" />
        <MenuLink href="/admin/alerts" label="Alertas" />
        <MenuLink href="/admin/announcements" label="Anuncios" />
        <MenuLink href="/admin/rewards" label="Recompensas" />
      </nav>
      <section id="identidad" className="rp-admin-setting">
        <div>
          <h2>Tu cuenta personal</h2>
          <p className="rp-muted">
            {identity.linked
              ? identity.name + ". Lo que apruebes o envíes queda a su nombre."
              : "Vincúlala para aprobar, acreditar pagos y enviar anuncios a tu nombre."}
          </p>
        </div>
        {!identity.linked && <AdminIdentity name={identity.name} />}
      </section>
      <CatalogToggle live={live} />
      <section className="rp-menu">
        <div className="rp-menu-row">
          <span>Apariencia</span>
          <ThemeSetting />
        </div>
      </section>
      <AdminLogout />
    </div>
  );
}
