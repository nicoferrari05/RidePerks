import { Platform } from "react-native";
import { Tabs } from "expo-router/tabs";
import { NativeTabs } from "expo-router/unstable-native-tabs";
import { useTheme } from "@/theme/theme";
import { Dock, type DockItems } from "./Dock";
import { SF } from "./DockIcon";

// The app's tab bar.
//
// iPhone: Apple's own tab bar (UITabBarController through Expo Router's
// NativeTabs). On iOS 26 that is Liquid Glass with everything the system
// gives it: it sits low on the screen like every other app, the glass lens
// follows the finger when sliding across the tabs, it shrinks while the
// page scrolls down, and it adapts to light and dark. Icons are SF Symbols
// (filled, as Apple's own apps show them); the selected tab takes the
// brand blue.
//
// Android (and the Expo web preview): the floating dock (Dock.tsx), with the
// same icons drawn for it, the ones the web app uses.

export type AppTab = DockItems[string] & {
  /** The route's file name inside the tab group. */
  name: string;
  /** Not shown (business staff only scan). Decided before the first render. */
  hidden?: boolean;
};

export function AppTabs({ tabs }: { tabs: AppTab[] }) {
  const { c } = useTheme();

  if (Platform.OS === "ios")
    return (
      // chartBar is the brand blue: #0066CC in light mode, #3D8FE0 in dark.
      <NativeTabs tintColor={c.chartBar} minimizeBehavior="onScrollDown">
        {tabs.map((tab) => (
          <NativeTabs.Trigger
            key={tab.name}
            name={tab.name}
            hidden={tab.hidden}
            // Screen.tsx leaves room for the bar itself; the automatic insets
            // would also push every page down from the notch, under which
            // Inicio's blue hero is drawn on purpose.
            disableAutomaticContentInsets
            // Before iOS 26 the bar stays solid over our pages.
            disableTransparentOnScrollEdge
            contentStyle={{ backgroundColor: c.bg }}
          >
            <NativeTabs.Trigger.Icon sf={SF[tab.icon][1]} />
            <NativeTabs.Trigger.Label>{tab.label}</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
        ))}
      </NativeTabs>
    );

  const items: DockItems = Object.fromEntries(
    tabs.filter((t) => !t.hidden).map((t) => [t.name, { label: t.label, icon: t.icon }]),
  );
  return (
    <Tabs
      tabBar={(props) => <Dock {...props} items={items} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg } }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} />
      ))}
    </Tabs>
  );
}
