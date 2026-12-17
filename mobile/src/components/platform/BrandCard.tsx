import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "@/theme/theme";

// The landing's identity on the few cards that speak for the brand (Inicio →
// Recompensas, the invitation card): the soft celeste "silk" gradient and the
// RidePerks symbol as a faint watermark; navy in dark mode. Same as .rp-brand-card
// on the web. Brand values live here so a new brand book only touches this.

export const brand = {
  light: { fg: "#0B1220", muted: "#3C4657", accent: "#0066CC" },
  dark: { fg: "#FFFFFF", muted: "rgba(255,255,255,0.72)", accent: "#8DC3E8" },
};

export function useBrandColors() {
  const { mode } = useTheme();
  return brand[mode === "dark" ? "dark" : "light"];
}

export function BrandCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { mode } = useTheme();
  const dark = mode === "dark";
  return (
    <View style={[{ borderRadius: 28, overflow: "hidden", padding: 22 }, style]}>
      <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          {dark ? (
            <>
              <LinearGradient id="bg" x1="0.3" y1="0" x2="0.7" y2="1">
                <Stop offset="0" stopColor="#16233D" />
                <Stop offset="1" stopColor="#0B1220" />
              </LinearGradient>
              <RadialGradient id="glow" cx="100" cy="110" r="70" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#3D8FE0" stopOpacity="0.55" />
                <Stop offset="1" stopColor="#3D8FE0" stopOpacity="0" />
              </RadialGradient>
            </>
          ) : (
            <>
              <LinearGradient id="bg" x1="0.42" y1="0" x2="0.58" y2="1">
                <Stop offset="0.28" stopColor="#EAF3FB" />
                <Stop offset="0.52" stopColor="#D6E9F7" />
                <Stop offset="0.74" stopColor="#A8D2EE" />
                <Stop offset="1" stopColor="#6AA9E6" />
              </LinearGradient>
              <RadialGradient id="glow" cx="8" cy="0" r="55" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
                <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
              </RadialGradient>
            </>
          )}
        </Defs>
        <Rect width="100" height="100" fill="url(#bg)" />
        <Rect width="100" height="100" fill="url(#glow)" />
      </Svg>
      <Image
        source={require("../../../assets/images/brand-mark.png")}
        tintColor={dark ? "#FFFFFF" : "#007FFA"}
        contentFit="contain"
        // From above the top edge to below the bottom one, whatever the
        // card's height: at a fixed 132 it left an empty band along the top
        // (the user, December 17, 2026).
        style={{ position: "absolute", right: -26, top: -10, bottom: -34, aspectRatio: 1, opacity: dark ? 0.08 : 0.12 }}
        accessible={false}
      />
      {children}
    </View>
  );
}
