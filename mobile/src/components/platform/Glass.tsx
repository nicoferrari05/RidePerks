import type { ReactNode } from "react";
import { Platform, View, type StyleProp, type ViewStyle } from "react-native";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { useTheme } from "@/theme/theme";

// Glass surfaces: the dock, the buttons that float over the brand gradient,
// the stat tiles on Inicio. On iOS 26+ they are Apple's Liquid Glass
// (expo-glass-effect); everywhere else a translucent pane with a hairline
// highlight, so the layout and contrast are the same.

function detect() {
  try {
    return Platform.OS === "ios" && isLiquidGlassAvailable();
  } catch {
    return false;
  }
}

/** True on iOS 26+ (real Liquid Glass). */
export const liquidGlass = detect();

export function Glass({
  children,
  style,
  tone = "surface",
  interactive = false,
  dark: forceDark = false,
  tint,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /**
   * surface: over the page (the dock): nearly opaque so text behind never
   * fights the labels. onColor: over the brand gradient: lighter and clearer.
   */
  tone?: "surface" | "onColor";
  /** Reacts to touch (iOS 26 only): buttons and the dock. */
  interactive?: boolean;
  /** Always the dark material: over photos, where light glass turned grey
   * and its labels vanished (seen on the iPhone, December 10, 2026). */
  dark?: boolean;
  /** A colour laid over the material (a navy shade behind white text). */
  tint?: string;
}) {
  const { mode } = useTheme();
  const dark = forceDark || mode === "dark";
  if (liquidGlass)
    return (
      <GlassView
        // A new view when the theme flips: iOS sometimes kept the old
        // material after Cuenta → Apariencia changed (Beneficios' search and
        // segmented control stayed light on a dark page, TestFlight,
        // December 17, 2026), so the prop alone isn't trusted.
        key={dark ? "dark" : "light"}
        glassEffectStyle={tone === "onColor" ? "clear" : "regular"}
        isInteractive={interactive}
        colorScheme={dark ? "dark" : "light"}
        tintColor={tint ?? (tone === "onColor" ? "rgba(255,255,255,0.10)" : undefined)}
        style={[{ overflow: "hidden" }, style]}
      >
        {children}
      </GlassView>
    );
  // Android has no blur behind the pane, so over the page it is
  // solid: at 86% the text scrolling under the dock showed through and
  // collided with its labels (seen in the emulator, December 7, 2026).
  const solid = Platform.OS === "android";
  const fill = tint
    ? tint
    : tone === "onColor"
      ? dark
        ? "rgba(255,255,255,0.10)"
        // 14, not 22: white letters on it keep 4.5 on the brand blue.
          : "rgba(255,255,255,0.14)"
      : dark
        ? solid
          ? "rgb(22,29,43)"
          : "rgba(22,29,43,0.88)"
        : solid
          ? "#ffffff"
          : "rgba(255,255,255,0.86)";
  const rim =
    tone === "onColor"
      ? "rgba(255,255,255,0.34)"
      : dark
        ? "rgba(255,255,255,0.10)"
        : "rgba(255,255,255,0.9)";
  return (
    <View
      style={[
        {
          overflow: "hidden",
          backgroundColor: fill,
          borderWidth: 1,
          borderColor: rim,
          // Frosted on the web; native falls back to the fill above.
          ...(Platform.OS === "web" ? ({ backdropFilter: tone === "onColor" ? "blur(22px)" : "blur(22px) saturate(180%)" } as object) : null),
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
