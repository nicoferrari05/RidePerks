import AuthPage from "@/components/platform/AuthPage";
export const metadata = {
  title: "Acceso de comercios · RidePerks",
  robots: { index: false, follow: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ cambio?: string }>;
}) {
  const p = await searchParams;
  return (
    <AuthPage
      mode="login"
      audience="business"
      next="/business"
      passwordChanged={p.cambio === "1"}
    />
  );
}
