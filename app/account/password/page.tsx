import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { currentProfile } from "@/lib/platform/data";
import { SubHeader } from "@/components/platform/ui";
import { PasswordForm } from "@/components/platform/Forms";
import PlatformThemeScript from "@/components/platform/ThemeScript";
import {
  checkRecoveryToken,
  readRecoveryLink,
  RECOVERY_COOKIE_NAME,
  RECOVERY_LINK_COOKIE,
} from "@/lib/recovery";
import "../../platform.css";
export const metadata = {
  title: "Contraseña · RidePerks",
  robots: { index: false, follow: false },
};
// Reached from the recovery email and from the business account screen.
export default async function Page() {
  const store = await cookies();
  // Our email's link needs no session: its token says whose password it is.
  const link = readRecoveryLink(store.get(RECOVERY_LINK_COOKIE)?.value);
  const profile = link ? null : await currentProfile();
  if (!link && !profile) redirect("/recover");
  const recovering =
    Boolean(link) ||
    checkRecoveryToken(store.get(RECOVERY_COOKIE_NAME)?.value, profile!.id);
  return (
    <div className="rp-app">
      <PlatformThemeScript />
      <main className="rp-main rp-stack">
        <SubHeader
          back={
            !profile
              ? "/login"
              : profile.role === "business"
                ? "/business/account"
                : "/driver/profile"
          }
          backLabel={profile ? "Volver a tu cuenta" : "Volver a iniciar sesión"}
          title="Contraseña"
        />
        <h2 className="rp-title">Elige tu nueva contraseña</h2>
        <p className="rp-muted">
          Elige una contraseña larga que no repitas en otros servicios.
        </p>
        <PasswordForm recovering={recovering} />
      </main>
    </div>
  );
}
