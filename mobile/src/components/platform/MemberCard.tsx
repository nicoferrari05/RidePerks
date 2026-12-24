import { useEffect } from "react";
import { Platform, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused } from "expo-router";
import Animated, {
  SensorType,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedSensor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { PressScale } from "@/components/PressScale";
import { EASE_OUT } from "@/components/motion";
import { font } from "@/theme/tokens";
import { NameSeal } from "./design";

// The driver's membership as a card (December 22, 2026): the start-up
// screen's waves, the logo, the name with its seal and until when it lasts.
// A light crosses it as the phone tilts, like a real one in the hand. The
// card itself never turns in 3D (no rotateX, rotateY or perspective): iOS
// cuts a turned layer, and everything around it, against the background
// (seen by the user on an iPhone, December 22, 2026). Used
// in Cuenta, Membresía and the onboarding. Without a membership the same
// card is dimmed, so what changes when they pay is visible.

const WAVES = require("../../../assets/images/card-waves.jpg");
const LOGO = require("../../../assets/images/splash-lockup.png");
const WHITE = "#ffffff";
const SOFT = "rgba(255,255,255,0.96)";
/** A bank card's shape. */
const RATIO = 1.586;

/** How the phone leans, -1 to 1, from the gravity sensor. Mounted only while
 * the card is on screen: a sensor left on would use battery in every tab. */
function Tilt({ x, y }: { x: SharedValue<number>; y: SharedValue<number> }) {
  const gravity = useAnimatedSensor(SensorType.GRAVITY, { interval: 40 });
  useAnimatedReaction(
    () => gravity.sensor.get(),
    (g) => {
      x.set(withSpring(Math.max(-1, Math.min(1, g.x / 5)), { damping: 22, stiffness: 90 }));
      // A phone in the hand rests at about 45 degrees: that's the middle.
      y.set(withSpring(Math.max(-1, Math.min(1, (Math.abs(g.y) - 6.5) / 4)), { damping: 22, stiffness: 90 }));
    },
  );
  return null;
}

export function MemberCard({
  name,
  detail,
  verified,
  active,
  label,
  value,
  onPress,
  hint,
  sealIn = false,
  style,
}: {
  name: string;
  /** Under the name: the app they drive for. */
  detail?: string;
  verified: boolean;
  active: boolean;
  /** Bottom right: "Activa hasta" and the date. */
  label: string;
  value?: string | null;
  onPress?: () => void;
  /** What tapping it opens, for screen readers. */
  hint?: string;
  /** The seal lands with a spring when it appears (the onboarding). */
  sealIn?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotion();
  const focused = useIsFocused();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const lit = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    lit.set(withTiming(active ? 1 : 0, { duration: 420, easing: EASE_OUT }));
  }, [active, lit]);

  // The light sits across the card and slides as it leans.
  const light = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() * 130 + y.get() * 30 }, { rotate: "18deg" }] }));
  const dim = useAnimatedStyle(() => ({ opacity: 1 - lit.get() }));

  const card = (
    <View style={styles.card}>
      <Image source={WAVES} contentFit="cover" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(38,56,84,0.62)" }, dim]} />
      <Animated.View pointerEvents="none" style={[styles.light, light]}>
        <LinearGradient
          colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.2)", "rgba(255,255,255,0)"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <View style={styles.content}>
        <Image source={LOGO} contentFit="contain" contentPosition="left" style={{ width: 128, height: 23 }} accessibilityLabel="RidePerks" />
        <View style={styles.foot}>
          <View style={{ flex: 1, gap: 2 }}>
            <NameSeal
              name={name}
              verified={verified}
              inverted
              landing={sealIn}
              color="#0a6fe0"
              size={18}
              style={{ fontFamily: font.semibold, fontSize: 19, lineHeight: 24, letterSpacing: -0.4, color: WHITE }}
            />
            {detail ? <Text numberOfLines={1} style={styles.small}>{detail}</Text> : null}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.small}>{label}</Text>
            {value ? <Text style={styles.value}>{value}</Text> : null}
          </View>
        </View>
      </View>
      {/* The edge of the card catches the light. */}
      <View pointerEvents="none" style={styles.edge} />
    </View>
  );
  return (
    <View style={[{ width: "100%", maxWidth: 420, alignSelf: "center" }, style]}>
      {focused && !reduce && Platform.OS !== "web" ? <Tilt x={x} y={y} /> : null}
      {onPress ? (
        <PressScale onPress={onPress} accessibilityRole="button" accessibilityHint={hint}>
          {card}
        </PressScale>
      ) : (
        card
      )}
    </View>
  );
}

const RADIUS = 24;
const styles = StyleSheet.create({
  card: {
    width: "100%",
    aspectRatio: RATIO,
    borderRadius: RADIUS,
    overflow: "hidden",
    backgroundColor: "#0459b8",
    boxShadow: "0 22px 40px -18px rgba(0, 30, 84, 0.75)",
  },
  light: { position: "absolute", top: "-40%", bottom: "-40%", left: "34%", width: "34%" },
  content: { flex: 1, justifyContent: "space-between", padding: 20 },
  foot: { flexDirection: "row", alignItems: "flex-end", gap: 14 },
  small: { fontFamily: font.regular, fontSize: 13.5, lineHeight: 18, color: SOFT },
  value: { fontFamily: font.semibold, fontSize: 15, lineHeight: 20, color: WHITE },
  edge: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: RADIUS,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
  },
});
