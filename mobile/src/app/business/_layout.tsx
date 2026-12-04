import { View } from "react-native";
import { AppTabs } from "@/components/platform/AppTabs";
import { useApi } from "@/lib/use-api";
import { useTheme } from "@/theme/theme";
import type { BusinessHome } from "@/components/platform/business";

// The business portal (BusinessNav on the web): owners get Escanear,
// Actividad, Beneficios and Cuenta; staff only scan, so Escanear and Cuenta.
export default function BusinessLayout() {
  const { c } = useTheme();
  const { data, error } = useApi<BusinessHome>("/api/app/business/home");
  // The native tab bar can't add or drop tabs once it's up (it would start
  // over), so it waits for the role. Usually instant: the home is cached.
  if (!data && !error) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  const owner = Boolean(data?.business) && data?.role === "owner";
  return (
    <AppTabs
      tabs={[
        { name: "index", label: "Escanear", icon: "scan" },
        { name: "activity", label: "Actividad", icon: "chart", hidden: !owner },
        { name: "benefits", label: "Beneficios", icon: "benefits", hidden: !owner },
        { name: "account", label: "Cuenta", icon: "account" },
      ]}
    />
  );
}
