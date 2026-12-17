import { redirect } from "next/navigation";
import { currentProfile } from "@/lib/platform/data";
import { SubHeader } from "@/components/platform/ui";
import { DeleteAccountForm } from "@/components/platform/AppForms";
import PlatformThemeScript from "@/components/platform/ThemeScript";
import "../../platform.css";
export const metadata = {
  title: "Eliminar cuenta · RidePerks",
  robots: { index: false, follow: false },
};
// Reached from Cuenta (driver and business). The account is closed right
// away: login blocked, personal data erased, history kept anonymous.
export default async function Page() {
  const profile = await currentProfile();
  if (!profile) redirect("/login");
  const business = profile.role === "business";
  return (
    <div className="rp-app">
      <PlatformThemeScript />
      <main className="rp-main rp-stack">
        <SubHeader
          back={business ? "/business/account" : "/driver/profile"}
          backLabel="Volver a tu cuenta"
          title="Eliminar cuenta"
        />
        {/* Short on purpose, like the app (December 17, 2026). */}
        <div className="rp-stack tight">
          <h2 className="rp-title">¿Eliminar tu cuenta?</h2>
          <p className="rp-muted">Esto no se puede deshacer.</p>
        </div>
        <ul className="rp-bullets">
          <li>No podrás volver a entrar con este correo.</li>
          <li>Borramos tus datos personales.</li>
          <li>Tus usos y pagos se guardan sin tu nombre.</li>
          {business ? (
            <li>Tu comercio sigue publicado hasta que lo demos de baja.</li>
          ) : (
            <li>Tu membresía no se reembolsa.</li>
          )}
        </ul>
        <DeleteAccountForm />
      </main>
    </div>
  );
}
