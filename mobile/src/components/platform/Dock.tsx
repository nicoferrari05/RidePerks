import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import type { BottomTabBarProps } from "expo-router/tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme/theme";
import { EASE_IN_OUT } from "@/components/motion";
import { PressScale } from "@/components/PressScale";
import { font } from "@/theme/tokens";
import { DockIcon, type DockIconName } from "./DockIcon";
import { Glass } from "./Glass";

// The floating tab bar on Android and the Expo web preview
// (components/ui/spotlight-dock.tsx on the web): a soft capsule with a pill
// that slides under the active destination, close to the bottom edge. The
// iPhone uses Apple's own tab bar instead (AppTabs.tsx).

export type DockItems = Record<string, { label: string; icon: DockIconName }>;

export function Dock({
  state,
  emitter,
  navigateToTab,
  items,
}: BottomTabBarProps & { items: DockItems }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const routes = state.routes.filter((r) => r.name in items);
  const active = routes.findIndex((r) => r.key === state.routes[state.index]?.key);
  const slot = routes.length ? (width - 12) / routes.length : 0;
  const x = useSharedValue(0);
  const reduce = useReducedMotion();
  // The pill moves across the bar (ease-in-out, 250ms). Its first placement,
  // a new width (rotation) and reduced motion put it there at once.
  const placedSlot = useRef(0);
  useEffect(() => {
    const to = Math.max(active, 0) * slot;
    if (reduce || placedSlot.current !== slot) {
      x.set(to);
      placedSlot.current = slot;
      return;
    }
    x.set(withTiming(to, { duration: 250, easing: EASE_IN_OUT }));
  }, [active, slot, reduce, x]);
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
        // Just above the system's gesture bar or buttons, not floating high.
        paddingBottom: Math.max(insets.bottom + 4, 12),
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
            <PressScale
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={item.label}
              onPress={() => {
                // Like the system tab bars: tapping the open tab again tells
                // its screen (Screen.tsx scrolls back to the top).
                emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (isActive) return;
                void Haptics.selectionAsync();
                navigateToTab(route.key);
              }}
              style={{
                flex: 1,
                height: 58,
                borderRadius: 24,
                overflow: "hidden",
                alignItems: "center",
                justifyContent: "center",
                gap: 4,
              }}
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
            </PressScale>
          );
        })}
          </View>
        </Glass>
      </View>
    </View>
  );
}
