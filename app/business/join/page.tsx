import { requireBusiness } from "@/lib/platform/data";
import { AcceptInvite, JoinAsStaff } from "@/components/platform/StaffForms";
import { readInvite } from "@/lib/platform/invite-link";
import { Heading, Logo } from "@/components/platform/ui";
import PlatformThemeScript from "@/components/platform/ThemeScript";
import "../../platform.css";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string }>;
}) {
  const { profile } = await requireBusiness();
  const { invite } = await searchParams;
  const token = readInvite(invite);
  return (
    <div className="rp-app">
      <PlatformThemeScript />
      <main className="rp-main rp-stack">
        <Logo />
        <Heading title="Únete al personal">
          {profile.full_name}, podrás validar beneficios del comercio que te
          invitó.
        </Heading>
        {/* A cut or missing code: they can paste the whole link instead. */}
        {token ? <AcceptInvite token={token} /> : <JoinAsStaff />}
      </main>
    </div>
  );
}
