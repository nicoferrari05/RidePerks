import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import type { BottomTabBarProps } from "expo-router/tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme/theme";
import { easeSnappy, font } from "@/theme/tokens";
import { DockIcon, type DockIconName } from "./DockIcon";
import { Glass } from "./Glass";

// The floating tab bar (components/ui/spotlight-dock.tsx on the web): a
// glass capsule (Liquid Glass on iOS 26) with a soft pill that slides under
// the active destination. Icons: SF Symbols on iOS, the dock's drawn set
// elsewhere (DockIcon).

export type DockItems = Record<string, { label: string; icon: DockIconName }>;

/** The driver's tabs (components/platform/Navigation.tsx). */
export const DRIVER_TABS: DockItems = {
  index: { label: "Inicio", icon: "home" },
  benefits: { label: "Beneficios", icon: "benefits" },
  history: { label: "Actividad", icon: "receipt" },
  account: { label: "Cuenta", icon: "account" },
};

/** The business portal's tabs (BusinessNav): owners get four, staff two. */
export function businessTabs(owner: boolean): DockItems {
  return owner
    ? {
        index: { label: "Escanear", icon: "scan" },
        activity: { label: "Actividad", icon: "chart" },
        benefits: { label: "Beneficios", icon: "benefits" },
        account: { label: "Cuenta", icon: "account" },
      }
    : {
        index: { label: "Escanear", icon: "scan" },
        account: { label: "Cuenta", icon: "account" },
      };
}

const ease = Easing.bezier(...easeSnappy);

export function Dock({
  state,
  navigateToTab,
  items = DRIVER_TABS,
}: BottomTabBarProps & { items?: DockItems }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const routes = state.routes.filter((r) => r.name in items);
  const active = routes.findIndex((r) => r.key === state.routes[state.index]?.key);
  const slot = routes.length ? (width - 12) / routes.length : 0;
  const x = useSharedValue(0);
  useEffect(() => {
    x.set(withTiming(Math.max(active, 0) * slot, { duration: 300, easing: ease }));
  }, [active, slot, x]);
  const bar = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        alignItems: "center",
        paddingHorizontal: 16,
        paddingBottom: 12 + insets.bottom,
      }}
    >
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{ width: "100%", maxWidth: 420, borderRadius: 30, boxShadow: c.dockShadow }}
      >
        <Glass interactive style={{ borderRadius: 30 }}>
          <View accessibilityRole="tablist" accessibilityLabel="Navegación" style={{ flexDirection: "row", padding: 6 }}>
            {slot > 0 && (
              <Animated.View
                pointerEvents="none"
                style={[
                  {
                    position: "absolute",
                    left: 6,
                    top: 6,
                    bottom: 6,
                    width: slot,
                    borderRadius: 24,
                    backgroundColor: c.dockSpot,
                  },
                  bar,
                ]}
              />
            )}
        {routes.map((route, index) => {
          const item = items[route.name];
          const isActive = index === active;
          const color = isActive ? c.dockFg : c.dockMuted;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={item.label}
              onPress={() => {
                if (!isActive) void Haptics.selectionAsync();
                navigateToTab(route.key);
              }}
              style={({ pressed }) => ({
                flex: 1,
                height: 58,
                borderRadius: 24,
                overflow: "hidden",
                alignItems: "center",
                justifyContent: "center",
                gap: 4,
                transform: [{ scale: pressed ? 0.94 : 1 }],
              })}
            >
              <DockIcon name={item.icon} active={isActive} color={color} />
              <Text
                numberOfLines={1}
                style={{
                  paddingHorizontal: 4,
                  fontFamily: font.medium,
                  fontSize: 11,
                  lineHeight: 11,
                  letterSpacing: -0.11,
                  color,
                }}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
          </View>
        </Glass>
      </View>
    </View>
  );
}
