import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { currentProfile } from "@/lib/platform/data";
import { SubHeader } from "@/components/platform/ui";
import { PasswordForm } from "@/components/platform/Forms";
import PlatformThemeScript from "@/components/platform/ThemeScript";
import { checkRecoveryToken, RECOVERY_COOKIE_NAME } from "@/lib/recovery";
import "../../platform.css";
export const metadata = {
  title: "Contraseña · RidePerks",
  robots: { index: false, follow: false },
};
// Reached from the recovery email and from the business account screen.
export default async function Page() {
  const profile = await currentProfile();
  if (!profile) redirect("/recover");
  const recovering = checkRecoveryToken(
    (await cookies()).get(RECOVERY_COOKIE_NAME)?.value,
    profile.id,
  );
  return (
    <div className="rp-app">
      <PlatformThemeScript />
      <main className="rp-main rp-stack">
        <SubHeader
          back={
            profile.role === "business"
              ? "/business/account"
              : "/driver/profile"
          }
          backLabel="Volver a tu cuenta"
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
