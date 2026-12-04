import { Platform } from "react-native";
import * as QuickActions from "expo-quick-actions";
import { IS_BUSINESS_APP } from "./variant";

// Long-pressing the drivers' app icon (#13): "Mostrar mi código" opens the
// last benefit used and generates its code at once, and "Beneficios" opens
// the catalog. The items are set from Inicio's data, so they follow the
// driver's last use, and cleared on sign-out. Expo Go and the web have no
// quick actions; the module then does nothing.

export type LastBenefit = { id: string; business: string } | null;

const ios = Platform.OS === "ios";

export function setDriverShortcuts(last: LastBenefit) {
  if (IS_BUSINESS_APP || Platform.OS === "web") return;
  const items: QuickActions.Action[] = [];
  if (last)
    items.push({
      id: "code",
      title: "Mostrar mi código",
      subtitle: last.business,
      icon: ios ? "symbol:qrcode" : null,
      params: { href: "/benefit/" + last.id + "?codigo=1" },
    });
  items.push({
    id: "benefits",
    title: "Beneficios",
    icon: ios ? "symbol:tag" : null,
    params: { href: "/benefits" },
  });
  QuickActions.setItems(items).catch(() => {});
}

export function clearShortcuts() {
  if (Platform.OS === "web") return;
  QuickActions.setItems([]).catch(() => {});
}
