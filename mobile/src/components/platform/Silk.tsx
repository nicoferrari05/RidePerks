import { useId, useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "@/theme/theme";

// The landing's "silk": the soft celeste-to-iris gradient with drifting
// light, painted behind a section (absolute fill). Brand values live here so
// a new brand book only touches this file.
//
// - "hero": deep iris at the top melting into the page (Inicio). White text
//   sits on its upper two thirds.
// - "card": the big-number card (Recompensas, Membresía). Since December
//   10, 2026 a small piece of the night band (navy, a blue bloom in one
//   corner) instead of the bright blue the user didn't like.
// - "glow": the page's white on top and a bloom of blue rising from the
//   bottom (the sign-in screens' footer), like the landing's closing section.
// - "night": the landing's membership band (December 10, 2026), light mode:
//   the brand's deepest navy down to a mid blue (NIGHT_END), a bloom behind
//   the middle. It ends on that blue; NightBand adds the melt into the page
//   below it, a fixed height that runs under the content.
// - "nightPage": the same night for a whole dark-mode page, behind
//   everything and still while the page scrolls (Screen's `night`): the
//   band and the rest of the page are one surface, no seam between them.
//
// The SVG gets its size in points from the box it fills: with percentages
// iOS kept the first, smaller layout and the card showed a dark corner.
// Gradient ids are per instance so two silks on one screen never mix.

/** Where the light-mode night band ends, and its melt into the page starts. */
export const NIGHT_END = "#2a6cbd";

export function Silk({
  variant,
  page: pageOverride,
  light = false,
}: {
  variant: "hero" | "glow" | "card" | "night" | "nightPage";
  /** The colour it melts into (default: the platform page). */
  page?: string;
  /** Always the light palette (the sign-in screens are light-only). */
  light?: boolean;
}) {
  const { mode, c } = useTheme();
  const dark = !light && mode === "dark";
  const page = pageOverride ?? c.bg;
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const id = (name: string) => name + "-" + uid;
  const url = (name: string) => "url(#" + id(name) + ")";
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        setSize((old) => (old && old.w === w && old.h === h ? old : { w, h }));
      }}
    >
      {size && (
        <Svg width={size.w} height={size.h} preserveAspectRatio="none" viewBox="0 0 100 100">
          <Defs>
            {variant === "nightPage" ? (
              <LinearGradient id={id("silk")} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#060b15" />
                <Stop offset="0.3" stopColor="#0b1a33" />
                <Stop offset="0.6" stopColor="#0b1528" />
                <Stop offset="1" stopColor="#0b1220" />
              </LinearGradient>
            ) : variant === "night" ? (
              <LinearGradient id={id("silk")} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#0b1220" />
                <Stop offset="0.42" stopColor="#0f1d38" />
                <Stop offset="0.72" stopColor="#173a6e" />
                <Stop offset="1" stopColor={NIGHT_END} />
              </LinearGradient>
            ) : variant === "card" ? (
              <LinearGradient id={id("silk")} x1="0.1" y1="0" x2="0.9" y2="1">
                <Stop offset="0" stopColor={dark ? "#101a2e" : "#0b1220"} />
                <Stop offset="0.6" stopColor={dark ? "#0f2142" : "#0f1d38"} />
                <Stop offset="1" stopColor={dark ? "#143061" : "#16336a"} />
              </LinearGradient>
            ) : variant === "hero" ? (
              <LinearGradient id={id("silk")} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={dark ? "#0b2a52" : "#0058b8"} />
                <Stop offset="0.42" stopColor={dark ? "#123a6e" : "#0b6fd6"} />
                <Stop offset="0.66" stopColor={dark ? "#1b4d8a" : "#3d8fe0"} />
                <Stop offset="0.86" stopColor={dark ? "#14243f" : "#cfe5f7"} />
                <Stop offset="1" stopColor={page} />
              </LinearGradient>
            ) : (
              <LinearGradient id={id("silk")} x1="0" y1="0" x2="0" y2="1">
                {/* Transparent on top, so shadows above it stay visible. */}
                <Stop offset="0" stopColor={page} stopOpacity={0} />
                <Stop offset="0.12" stopColor={page} stopOpacity={0} />
                <Stop offset="0.36" stopColor={dark ? "#10284d" : "#cfe4f5"} />
                <Stop offset="0.58" stopColor={dark ? "#1a4f92" : "#5aa8ec"} />
                <Stop offset="0.8" stopColor={dark ? "#1d5fb0" : "#0a6fe0"} />
                <Stop offset="1" stopColor={dark ? "#164a8c" : "#0058b8"} />
              </LinearGradient>
            )}
            <RadialGradient id={id("light")} cx="0.5" cy="0.5" r="0.5">
              <Stop offset="0" stopColor="#ffffff" stopOpacity={dark ? 0.16 : 0.42} />
              <Stop offset="1" stopColor="#ffffff" stopOpacity="0" />
            </RadialGradient>
            {/* The landing's bloom: pale at its heart, through the brand blues, to night. */}
            <RadialGradient id={id("bloom")} cx="0.5" cy="0.5" r="0.5">
              <Stop offset="0" stopColor={dark ? "#3d8fe0" : "#8dc3e8"} stopOpacity={0.95} />
              <Stop offset="0.3" stopColor="#2a80d8" stopOpacity={0.85} />
              <Stop offset="0.55" stopColor="#0066cc" stopOpacity={0.6} />
              <Stop offset="0.8" stopColor="#003b80" stopOpacity={0.3} />
              <Stop offset="1" stopColor="#0b1a33" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={id("cyan")} cx="0.5" cy="0.5" r="0.5">
              <Stop offset="0" stopColor="#5fd0ff" stopOpacity={dark ? 0.22 : 0.45} />
              <Stop offset="1" stopColor="#5fd0ff" stopOpacity="0" />
            </RadialGradient>
            <LinearGradient id={id("foot")} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={page} stopOpacity={0} />
              <Stop offset="0.55" stopColor={page} stopOpacity={0.45} />
              <Stop offset="1" stopColor={page} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width="100" height="100" fill={url("silk")} />
          {variant === "nightPage" ? (
            <>
              {/* The bloom behind the profile, fading out before the menus. */}
              <Ellipse cx="74" cy="30" rx="82" ry="26" fill={url("bloom")} opacity={0.75} />
              <Ellipse cx="6" cy="10" rx="44" ry="14" fill={url("cyan")} opacity={0.3} />
              <Ellipse cx="20" cy="78" rx="70" ry="22" fill={url("bloom")} opacity={0.18} />
            </>
          ) : variant === "night" ? (
            <>
              {/* Fades out before the bottom edge, so the melt below has no seam. */}
              <Ellipse cx="72" cy="60" rx="80" ry="28" fill={url("bloom")} opacity={0.8} />
              <Ellipse cx="8" cy="16" rx="46" ry="20" fill={url("cyan")} opacity={0.35} />
              <Ellipse cx="96" cy="4" rx="40" ry="16" fill={url("light")} opacity={0.25} />
            </>
          ) : variant === "card" ? (
            <>
              <Ellipse cx="92" cy="104" rx="72" ry="62" fill={url("bloom")} opacity={0.85} />
              <Ellipse cx="0" cy="0" rx="50" ry="40" fill={url("cyan")} opacity={0.25} />
            </>
          ) : variant === "hero" ? (
            <>
              <Ellipse cx="86" cy="-2" rx="44" ry="22" fill={url("light")} />
              <Ellipse cx="6" cy="34" rx="40" ry="18" fill={url("cyan")} opacity={0.6} />
            </>
          ) : (
            <>
              <Ellipse cx="18" cy="92" rx="62" ry="26" fill={url("cyan")} />
              <Ellipse cx="82" cy="58" rx="48" ry="22" fill={url("light")} />
            </>
          )}
        </Svg>
      )}
    </View>
  );
}
