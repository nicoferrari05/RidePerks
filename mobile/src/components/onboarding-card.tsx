import { useEffect } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import QRCodeSvg from "react-qr-code";
import Animated, {
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { MemberCard } from "@/components/platform/MemberCard";
import { EASE_IN_OUT, EASE_OUT } from "@/components/motion";
import { WEB_URL } from "@/lib/config";
import { font } from "@/theme/tokens";

// The driver's own card, on the onboarding's blue (December 22, 2026). It
// was empty blue before. The card goes along with the answers and shows
// what each step does to it: it takes the app they drive for, then its
// seal ("Verifícate"), lights up ("Activa tu membresía") and turns over to
// its code ("Muestra tu código"). The welcome shows it with their name.

const W = 300;
const H = Math.round(W / 1.586);
const MOVE = { stiffness: 130, damping: 16, mass: 1 } as const;

/** The size it gets in that room (1 = 300 points wide), or 0 when the blue is
 * too short for it (a small phone): the plain gradient, as before. */
export function onboardingCardScale(room: number, width: number) {
  const scale = Math.min(1.08, room / H, (width - 56) / W);
  return scale >= 0.5 ? scale : 0;
}

export function OnboardingCard({
  visible,
  top,
  bottom,
  name,
  detail,
  verified = false,
  active = false,
  turned = false,
  value,
  delay = 0,
}: {
  visible: boolean;
  /** The room it has on the blue, in points from the top. */
  top: number;
  bottom: number;
  name: string;
  detail: string;
  verified?: boolean;
  active?: boolean;
  /** Its back: the code for the counter. */
  turned?: boolean;
  value: string;
  delay?: number;
}) {
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const room = bottom - top;
  const scale = onboardingCardScale(room, width);
  const shown = visible && scale > 0;
  const y = top + room / 2 - H / 2;

  const at = useSharedValue(shown ? 1 : 0);
  const place = useSharedValue(y);
  const size = useSharedValue(Math.max(0.5, scale));
  const turn = useSharedValue(turned ? 1 : 0);

  useEffect(() => {
    at.set(
      shown
        ? withDelay(at.get() > 0.01 ? 0 : 240 + delay, withTiming(1, { duration: 420, easing: EASE_OUT, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never)
        : withTiming(0, { duration: 150, easing: EASE_OUT, reduceMotion: ReduceMotion.Never }),
    );
  }, [at, delay, shown]);
  useEffect(() => {
    if (!shown) return;
    const jump = reduce || at.get() < 0.01;
    place.set(jump ? y : withSpring(y, MOVE));
    size.set(jump ? scale : withSpring(scale, MOVE));
  }, [at, place, reduce, scale, shown, size, y]);
  useEffect(() => {
    const to = turned ? 1 : 0;
    turn.set(reduce ? withTiming(to, { duration: 180 }) : withTiming(to, { duration: 640, easing: EASE_IN_OUT }));
  }, [reduce, turn, turned]);

  const box = useAnimatedStyle(() => ({
    opacity: at.get(),
    transform: [
      { translateY: place.get() + (reduce ? 0 : (1 - at.get()) * -26) },
      { scale: size.get() * (reduce ? 1 : interpolate(at.get(), [0, 1], [0.94, 1])) },
    ],
  }));
  // Each face shows for its half of the turn; with reduced motion, a fade. The
  // turn is drawn in the plane, narrowing to nothing and opening again: a real
  // 3D one is cut against the blue on iOS (see MemberCard).
  const front = useAnimatedStyle(() => ({
    opacity: reduce ? 1 - turn.get() : turn.get() < 0.5 ? 1 : 0,
    transform: reduce ? [] : [{ scaleX: Math.max(0.01, Math.cos(turn.get() * Math.PI)) }],
  }));
  const back = useAnimatedStyle(() => ({
    opacity: reduce ? turn.get() : turn.get() < 0.5 ? 0 : 1,
    transform: reduce ? [] : [{ scaleX: Math.max(0.01, -Math.cos(turn.get() * Math.PI)) }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      // It repeats what the step says: nothing to add for VoiceOver.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ position: "absolute", top: 0, left: (width - W) / 2, width: W, height: H }, box]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, front]}>
        <MemberCard name={name} detail={detail} verified={verified} active={active} label="Membresía" value={value} sealIn />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.back, back]}>
        <View style={{ padding: 4, backgroundColor: "#ffffff" }}>
          <QRCodeSvg value={WEB_URL} size={H - 52} level="M" />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text allowFontScaling={false} style={styles.code}>
            4K7P2A
          </Text>
          <Text allowFontScaling={false} style={styles.note}>
            Tu código
          </Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: "#ffffff",
    boxShadow: "0 22px 40px -18px rgba(0, 30, 84, 0.75)",
  },
  code: { fontFamily: "JetBrainsMono_600SemiBold", fontSize: 21, letterSpacing: 1.6, color: "#0b1220" },
  note: { fontFamily: font.regular, fontSize: 13.5, lineHeight: 18, color: "#4b5565" },
});
