import AuthPage from "@/components/platform/AuthPage";
export const metadata = {
  title: "Recuperar acceso · RidePerks",
  robots: { index: false, follow: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return <AuthPage mode="recover" error={(await searchParams).error === "expired"} />;
}
