import { Redirect } from "expo-router";
import { useQuickActionRouting } from "expo-quick-actions/router";
import { AppTabs, type AppTab } from "@/components/platform/AppTabs";
import { useSession } from "@/lib/session";

// The driver's four destinations, like components/platform/Navigation.tsx:
// Comercios lives inside Beneficios; membership, verification, help and
// settings live inside Cuenta.
const TABS: AppTab[] = [
  { name: "index", label: "Inicio", icon: "home" },
  { name: "benefits", label: "Beneficios", icon: "benefits" },
  { name: "history", label: "Actividad", icon: "history" },
  { name: "account", label: "Cuenta", icon: "account" },
];

export default function TabsLayout() {
  const { state } = useSession();
  // A shortcut from the app icon (#13) opens its screen once the tabs exist.
  useQuickActionRouting();
  // A new driver sees the welcome screens first (the web sends them from
  // Inicio to /driver/welcome the same way).
  if (state.status === "signedIn" && state.profile.onboarded_at === null)
    return <Redirect href="/welcome" />;
  return <AppTabs tabs={TABS} />;
}
