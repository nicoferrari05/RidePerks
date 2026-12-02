import AuthPage from "@/components/platform/AuthPage";
export const metadata = {
  title: "Crear cuenta · RidePerks",
  robots: { index: false, follow: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string | string[] }>;
}) {
  // /r/CODE (an invitation link) lands here with ?ref=CODE.
  const ref = (await searchParams).ref;
  const referral =
    typeof ref === "string" ? ref.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) : "";
  return <AuthPage mode="register" referral={referral} />;
}
