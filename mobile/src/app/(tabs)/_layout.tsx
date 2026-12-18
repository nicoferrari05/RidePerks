import { useEffect } from "react";
import { router } from "expo-router";
import { useQuickActionRouting } from "expo-quick-actions/router";
import { AppTabs, type AppTab } from "@/components/platform/AppTabs";
import { chosenPlan, takeAfterWelcome } from "@/lib/after-welcome";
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
  // A new driver sees the welcome screens first: app/_layout.tsx only
  // offers these tabs once the driver is onboarded. A Redirect here used
  // to send them to /welcome, but right after signing up it raced the
  // sign-in switch and left a blank screen (TestFlight, December 17, 2026).
  // "Verificar ahora" on the welcome screens opens Verificación now; the
  // paywall's button, for an account already verified, opens the payment.
  useEffect(() => {
    if (state.status !== "signedIn") return;
    const next = takeAfterWelcome();
    if (next === "verify") router.push("/settings/verify");
    else if (next === "pay")
      router.push({ pathname: "/settings/membership", params: { pagar: "1", plan: chosenPlan() ?? "monthly" } });
  }, [state.status]);
  return <AppTabs tabs={TABS} />;
}
