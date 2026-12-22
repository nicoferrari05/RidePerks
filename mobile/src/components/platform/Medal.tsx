import { useId, useMemo, useState } from "react";
import { Text, View } from "react-native";
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// A "logro" (December 22, 2026): a medal with the number it stands for, in
// the shape of the verified seal and the brand's blues. Not reached yet, it
// is flat and a ring says how close it is. No icons: the number is the medal.

/** What the server sends for each mark (lib/platform/milestones.ts). */
export type Milestone = {
  id: string;
  face: string;
  title: string;
  line: string;
  reached: boolean;
  progress: number;
  left: string | null;
};

/** The seal's edge: twelve soft lobes, drawn once. */
const EDGE = (() => {
  const steps = 180;
  const points = Array.from({ length: steps }, (_, i) => {
    const a = (i / steps) * Math.PI * 2;
    const r = 46.4 + 2.1 * Math.cos(a * 12);
    return (50 + r * Math.sin(a)).toFixed(2) + " " + (50 - r * Math.cos(a)).toFixed(2);
  });
  return "M" + points.join("L") + "Z";
})();

/** Rim light, rim shade, face light, face shade: deeper blue as marks grow. */
const TONES = [
  ["#8dc3e8", "#0b6fd6", "#3d8fe0", "#0066cc"],
  ["#6db4f2", "#0058b8", "#0b6fd6", "#0058b8"],
  ["#4d9fee", "#003f8a", "#0066cc", "#004a9e"],
  ["#5aa8ec", "#0b1f42", "#0a4b98", "#0b2a5c"],
] as const;
const ORDER = ["uses-1", "saved-15", "uses-10", "saved-50", "saved-100", "uses-50", "saved-250", "uses-100", "saved-500", "saved-1000"];
const toneOf = (id: string) => TONES[Math.min(TONES.length - 1, Math.floor(Math.max(0, ORDER.indexOf(id)) / 3))];

const RING = 2 * Math.PI * 39;

export function Medal({ milestone: m, size = 84 }: { milestone: Milestone; size?: number }) {
  const { c } = useTheme();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const id = (name: string) => name + "-" + uid;
  const url = (name: string) => "url(#" + id(name) + ")";
  const [rimLight, rimShade, faceLight, faceShade] = toneOf(m.id);
  const letters = m.face.length;
  const type = size * (letters <= 2 ? 0.36 : letters === 3 ? 0.28 : letters === 4 ? 0.23 : 0.185);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={m.title + (m.reached ? ", logrado" : m.left ? ". " + m.left : "")}
      style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: "absolute" }}>
        <Defs>
          <LinearGradient id={id("rim")} x1="0.15" y1="0" x2="0.85" y2="1">
            <Stop offset="0" stopColor={rimLight} />
            <Stop offset="1" stopColor={rimShade} />
          </LinearGradient>
          {/* The face sinks into the rim: dark above, light below. */}
          <LinearGradient id={id("face")} x1="0.2" y1="0" x2="0.8" y2="1">
            <Stop offset="0" stopColor={faceShade} />
            <Stop offset="1" stopColor={faceLight} />
          </LinearGradient>
          <RadialGradient id={id("shine")} cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor="#ffffff" stopOpacity={0.5} />
            <Stop offset="1" stopColor="#ffffff" stopOpacity={0} />
          </RadialGradient>
          <ClipPath id={id("edge")}>
            <Path d={EDGE} />
          </ClipPath>
        </Defs>
        {m.reached ? (
          <>
            <Path d={EDGE} fill={url("rim")} />
            <G clipPath={url("edge")}>
              <Ellipse cx={26} cy={14} rx={46} ry={30} fill={url("shine")} />
            </G>
            <Circle cx={50} cy={50} r={36.5} fill={url("face")} />
            <Circle cx={50} cy={50} r={36.5} fill="none" stroke={rimShade} strokeOpacity={0.55} strokeWidth={1} />
            <Circle cx={50} cy={50} r={35.2} fill="none" stroke="#ffffff" strokeOpacity={0.22} strokeWidth={0.8} />
          </>
        ) : (
          <>
            <Path d={EDGE} fill={c.surface2} />
            <Circle cx={50} cy={50} r={36} fill={c.raised} />
            {m.progress > 0 ? (
              <Circle
                cx={50}
                cy={50}
                r={39}
                fill="none"
                stroke={c.greenLine}
                strokeWidth={4}
                strokeLinecap="round"
                strokeDasharray={[Math.max(0.5, RING * m.progress), RING]}
                transform="rotate(-90 50 50)"
              />
            ) : null}
          </>
        )}
      </Svg>
      <Text
        allowFontScaling={false}
        style={{
          fontFamily: font.bold,
          fontSize: type,
          lineHeight: type * 1.2,
          letterSpacing: -type * 0.045,
          color: m.reached ? "#ffffff" : c.muted,
        }}
      >
        {m.face}
      </Text>
    </View>
  );
}

/** The large medal of a detail or a celebration: it turns with the finger
 * and swings back, like something held. */
export function TurningMedal({ milestone, size = 168 }: { milestone: Milestone; size?: number }) {
  const reduce = useReducedMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const back = useMemo(() => ({ stiffness: 120, damping: 11, mass: 0.8 }), []);
  const [half] = useState(size / 2);
  const pan = usePanGesture({
    enabled: !reduce,
    onUpdate: (e) => {
      y.set(Math.max(-38, Math.min(38, (e.translationX / half) * 26)));
      x.set(Math.max(-30, Math.min(30, (-e.translationY / half) * 22)));
    },
    onDeactivate: () => {
      x.set(withSpring(0, back));
      y.set(withSpring(0, back));
    },
  });
  // Drawn as a turn without being one: narrower and slanted, in the plane.
  // A real 3D turn is cut against the background on iOS (MemberCard).
  const style = useAnimatedStyle(() => {
    const across = (y.get() * Math.PI) / 180;
    const down = (x.get() * Math.PI) / 180;
    return {
      transform: [
        { translateX: y.get() * 0.3 },
        { translateY: -x.get() * 0.3 },
        { scaleX: Math.cos(across) },
        { scaleY: Math.cos(down) },
        { rotate: across * down * 0.35 + "rad" },
      ],
    };
  });
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={style}>
        <Medal milestone={milestone} size={size} />
      </Animated.View>
    </GestureDetector>
  );
}
