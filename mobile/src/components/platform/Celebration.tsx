import { useEffect, useId, useMemo, useState } from "react";
import { Alert, BackHandler, Platform, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import * as Haptics from "expo-haptics";
import { Share2 } from "lucide-react-native";
import Animated, {
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { confetti } from "@/components/beui/Confetti";
import { NumberTicker } from "@/components/beui/NumberTicker";
import { DrawnPath, SparkBurst, type PathSegment } from "@/components/beui/primitives";
import { EASE_IN_OUT, EASE_OUT } from "@/components/motion";
import { PressScale } from "@/components/PressScale";
import { money } from "@/lib/format";
import { shareServerImage } from "@/lib/share-file";
import { font } from "@/theme/tokens";
import { TurningMedal, type Milestone } from "./Medal";

// The moment a benefit is confirmed (December 22, 2026, the user: "que se
// sienta premiado"). The blue of the start-up screen opens from the code,
// the business's logo lands with its check, the saving rolls up and the bar
// moves toward the next mark. Every use gets this; the first one ever, and
// each mark passed, also get their medal and the confetti, so those days
// stay special (as Duolingo keeps its big celebrations for milestones).

export type Reward = {
  points: number;
  month: { total: number; count: number };
  total: { total: number; count: number };
  milestone: Milestone | null;
  next: (Milestone & { from: number }) | null;
};

const WAVES = require("../../../assets/images/intro-waves.jpg");
const WHITE = "#ffffff";
const SOFT = "rgba(255,255,255,0.86)";
const CHECK: PathSegment[] = [
  [5, 12.5, 10, 17.5],
  [10, 17.5, 19, 7],
];
/** The whole opening: the blue covers, then each piece in its turn. */
const AT = { waves: 220, hero: 300, words: 460, amount: 560, panel: 1250, bar: 1500, actions: 1450 };
const FADE = { duration: 260, easing: EASE_OUT, reduceMotion: ReduceMotion.Never } as const;

/** Fades in and rises 14 points at its turn; with reduced motion, fades. */
function Rise({ at, still, children, style }: { at: number; still: boolean; children: React.ReactNode; style?: object }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(still ? 0 : at, withTiming(1, { ...FADE, duration: 420 }), ReduceMotion.Never));
  }, [at, p, still]);
  const moving = useAnimatedStyle(() => ({
    opacity: p.get(),
    transform: still ? [] : [{ translateY: (1 - p.get()) * 14 }],
  }));
  return <Animated.View style={[style, moving]}>{children}</Animated.View>;
}

export function Celebration({
  amount,
  business,
  logo,
  first,
  reward,
  from,
  onDone,
}: {
  /** What this use saved; null when the benefit has no exact amount. */
  amount: number | null;
  business: string;
  logo: string | null;
  /** The driver's first use ever. */
  first: boolean;
  /** Missing from older servers: then only the saving shows. */
  reward: Reward | null;
  /** Where the code was, in window points: the blue opens from there. */
  from?: { x: number; y: number };
  onDone: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const small = height < 720;
  const medal = first
    ? (reward?.milestone ?? {
        id: "uses-1",
        face: "1",
        title: "Primer beneficio",
        line: "",
        reached: true,
        progress: 1,
        left: null,
      })
    : (reward?.milestone ?? null);
  const special = Boolean(medal);
  const [burst, setBurst] = useState(0);
  const [sharing, setSharing] = useState(false);

  const origin = from ?? { x: width / 2, y: height * 0.42 };
  // Far enough to cover the furthest corner.
  const reach = useMemo(
    () => Math.ceil(Math.hypot(Math.max(origin.x, width - origin.x), Math.max(origin.y, height - origin.y))) + 20,
    [height, origin.x, origin.y, width],
  );
  const open = useSharedValue(0);
  const waves = useSharedValue(0);
  const pop = useSharedValue(0);
  const draw = useSharedValue(0);

  useEffect(() => {
    open.set(withTiming(1, { duration: reduce ? 200 : 620, easing: reduce ? EASE_OUT : EASE_IN_OUT, reduceMotion: ReduceMotion.Never }));
    waves.set(withDelay(reduce ? 0 : AT.waves, withTiming(1, { ...FADE, duration: 420 }), ReduceMotion.Never));
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (reduce) {
      pop.set(withTiming(1, FADE));
      draw.set(1);
      return;
    }
    pop.set(
      withDelay(
        AT.hero,
        special
          ? withSpring(1, { stiffness: 110, damping: 12, mass: 0.9 })
          : withSequence(withTiming(1.08, { duration: 240, easing: EASE_OUT }), withSpring(1, { stiffness: 260, damping: 16 })),
      ),
    );
    draw.set(withDelay(AT.hero + 260, withTiming(1, { duration: 320, easing: EASE_OUT })));
    const timers = [
      setTimeout(() => setBurst(1), AT.hero + 260),
      // A light tick for each digit as it rolls, and one firm at the end.
      ...[0, 1, 2, 3, 4].map((i) => setTimeout(() => void Haptics.selectionAsync(), AT.amount + 160 + i * 130)),
      setTimeout(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), AT.amount + 900),
    ];
    if (special)
      timers.push(
        setTimeout(() => {
          const colors = ["#ffffff", "#cfe6f8", "#8dc3e8", "#0b1220", "#5fb0ff"];
          confetti({ origin: { x: 0, y: height * 0.5 }, angle: 62, spread: 46, power: 1.45, count: 55, colors });
          confetti({ origin: { x: width, y: height * 0.5 }, angle: 118, spread: 46, power: 1.45, count: 55, colors });
        }, AT.amount + 260),
      );
    return () => timers.forEach(clearTimeout);
    // Once, when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onDone();
      return true;
    });
    return () => sub.remove();
  }, [onDone]);

  const cover = useAnimatedStyle(() => (reduce ? { opacity: open.get() } : { transform: [{ scale: open.get() }] }));
  const picture = useAnimatedStyle(() => ({ opacity: waves.get() }));
  const hero = useAnimatedStyle(() =>
    reduce
      ? { opacity: pop.get() }
      : special
        ? {
            opacity: interpolate(pop.get(), [0, 0.25], [0, 1], "clamp"),
            transform: [
              { scale: interpolate(pop.get(), [0, 1], [0.8, 1]) },
              // It comes round like a coin, in the plane (see MemberCard).
              { scaleX: Math.max(0.03, Math.cos(((1 - pop.get()) * 88 * Math.PI) / 180)) },
            ],
          }
        : {
            opacity: interpolate(pop.get(), [0, 0.5], [0, 1], "clamp"),
            transform: [{ scale: interpolate(pop.get(), [0, 1, 1.08], [0.7, 1, 1.08]) }],
          },
  );

  async function share() {
    if (sharing) return;
    setSharing(true);
    try {
      await shareServerImage("/api/app/driver/share-card", "rideperks-ahorro.png", "Mi ahorro con RidePerks");
    } catch (e) {
      Alert.alert("No pudimos crear la imagen", e instanceof Error ? e.message : "Intenta nuevamente.");
    } finally {
      setSharing(false);
    }
  }

  const text = amount === null ? "" : money(amount);
  const big = Math.min(104, Math.max(64, (width - 40) / Math.max(3.4, text.length * 0.62)));
  const label = first ? "¡Tu primer ahorro!" : "Ahorraste";
  const spoken =
    (amount === null ? "Beneficio confirmado" : (first ? "Tu primer ahorro: " : "Ahorraste ") + text) + " en " + business + ".";

  return (
    <View style={[StyleSheet.absoluteFill, { overflow: "hidden" }]} accessibilityViewIsModal>
      <StatusBar style="light" />
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: origin.x - reach,
            top: origin.y - reach,
            width: reach * 2,
            height: reach * 2,
            borderRadius: reach,
            backgroundColor: "#0a6fe0",
          },
          reduce && { left: 0, top: 0, width, height, borderRadius: 0 },
          cover,
        ]}
      />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, picture]}>
        <Image source={WAVES} contentFit="cover" style={StyleSheet.absoluteFill} />
        {/* A deeper blue over the waves, so the small white text reads. */}
        <LinearGradient
          colors={["rgba(0,64,150,0.42)", "rgba(0,58,140,0.5)", "rgba(0,46,116,0.72)"]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      <View
        style={{
          flex: 1,
          width: "100%",
          maxWidth: 560,
          alignSelf: "center",
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 16,
          paddingHorizontal: 20,
        }}
      >
        <View
          accessible
          accessibilityLiveRegion="assertive"
          accessibilityLabel={spoken}
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          <View style={{ alignItems: "center", justifyContent: "center" }}>
          {medal ? <Animated.View pointerEvents="none" style={[styles.glow, picture]}><Glow size={small ? 270 : 350} /></Animated.View> : null}
          <Animated.View style={hero}>
            {medal ? (
              <TurningMedal milestone={medal} size={small ? 128 : 164} />
            ) : (
              <View style={{ width: 100, height: 100 }}>
                <View
                  style={{
                    width: 100,
                    height: 100,
                    borderRadius: 30,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: WHITE,
                    boxShadow: "0 18px 40px -16px rgba(0, 24, 70, 0.7)",
                  }}
                >
                  {logo ? (
                    <Image source={{ uri: logo }} contentFit="contain" style={{ width: 82, height: 82, borderRadius: 18 }} />
                  ) : (
                    <Text style={{ fontFamily: font.bold, fontSize: 34, color: "#0066cc" }}>{business.trim().charAt(0).toUpperCase()}</Text>
                  )}
                </View>
                <View style={styles.seal}>
                  <SparkBurst id={burst} color={WHITE} count={10} distance={40} ring ringSize={40} />
                  <DrawnPath segments={CHECK} size={20} strokeWidth={3.4} color="#0066cc" progress={draw} />
                </View>
              </View>
            )}
          </Animated.View>
          </View>

          <Rise at={AT.words} still={reduce} style={{ marginTop: small ? 18 : 28 }}>
            <Text style={{ textAlign: "center", fontFamily: font.semibold, fontSize: first ? 24 : 19, letterSpacing: -0.4, color: WHITE }}>
              {amount === null ? (first ? "¡Tu primer beneficio!" : "Beneficio confirmado") : label}
            </Text>
          </Rise>
          {amount === null ? null : (
            <Rise at={AT.amount} still={reduce}>
              <NumberTicker
                text={text}
                stagger={70}
                duration={1000}
                containerStyle={{ marginTop: 2 }}
                style={{ fontFamily: font.semibold, fontSize: big, lineHeight: big * 1.12, letterSpacing: -big * 0.05, color: WHITE }}
              />
            </Rise>
          )}
          <Rise at={AT.amount + 120} still={reduce} style={{ marginTop: 4 }}>
            <Text style={{ textAlign: "center", fontFamily: font.regular, fontSize: 16, lineHeight: 22, color: SOFT }}>
              en {business}
            </Text>
          </Rise>
        </View>

        {reward ? (
          <Rise at={AT.panel} still={reduce} style={{ marginBottom: 20 }}>
            <Summary reward={reward} still={reduce} announce={medal && !first ? medal.title : null} />
          </Rise>
        ) : null}

        <Rise at={AT.actions} still={reduce} style={{ gap: 6 }}>
          <PressScale
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onDone();
            }}
            accessibilityRole="button"
            style={{ minHeight: 54, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: WHITE }}
          >
            <Text style={{ fontFamily: font.semibold, fontSize: 16, color: "#0b1220" }}>Listo</Text>
          </PressScale>
          {/* No share sheet for a file on the web preview. */}
          {reward && reward.total.total > 0 && Platform.OS !== "web" ? (
            <PressScale
              onPress={() => void share()}
              accessibilityRole="button"
              style={{ minHeight: 48, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center" }}
            >
              <Share2 size={16} color={WHITE} />
              <Text style={{ fontFamily: font.medium, fontSize: 15, color: WHITE }}>{sharing ? "Creando…" : "Compartir mi ahorro"}</Text>
            </PressScale>
          ) : null}
        </Rise>
      </View>
    </View>
  );
}

/** What the use added: points, the month, and the bar to the next mark. */
function Summary({ reward, still, announce }: { reward: Reward; still: boolean; announce: string | null }) {
  const bar = useSharedValue(reward.next && !still ? reward.next.from : (reward.next?.progress ?? 1));
  const [track, setTrack] = useState(0);
  const target = reward.next?.progress ?? 1;
  useEffect(() => {
    if (!still) bar.set(withDelay(AT.bar, withTiming(target, { duration: 900, easing: EASE_IN_OUT })));
  }, [bar, still, target]);
  // Slides inside a clipped track: only the transform moves.
  const fill = useAnimatedStyle(() => ({ transform: [{ translateX: (bar.get() - 1) * track }] }));
  const stats = [
    { label: "este mes", value: money(reward.month.total) },
    { label: reward.total.count === 1 ? "uso" : "usos", value: String(reward.total.count) },
    ...(reward.points > 0 ? [{ label: "puntos", value: "+" + reward.points }] : []),
  ];
  return (
    <View style={styles.panel}>
      <View style={{ flexDirection: "row" }}>
        {stats.map((s) => (
          <View key={s.label} accessible accessibilityLabel={s.value + " " + s.label} style={{ flex: 1, alignItems: "center", gap: 1 }}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: font.semibold, fontSize: 20, letterSpacing: -0.4, color: WHITE, fontVariant: ["tabular-nums"] }}>
              {s.value}
            </Text>
            <Text style={{ fontFamily: font.regular, fontSize: 13.5, color: SOFT }}>{s.label}</Text>
          </View>
        ))}
      </View>
      {announce ? (
        <Text style={{ textAlign: "center", fontFamily: font.semibold, fontSize: 16, color: WHITE }}>Nuevo logro: {announce}</Text>
      ) : null}
      {reward.next ? (
        <View accessible accessibilityLabel={reward.next.left + " para " + reward.next.face} style={{ gap: 9 }}>
          <View
            onLayout={(e) => setTrack(e.nativeEvent.layout.width)}
            style={{ height: 8, borderRadius: 999, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.26)" }}
          >
            {track > 0 ? (
              <Animated.View style={[{ width: track, height: 8, borderRadius: 999, backgroundColor: WHITE }, fill]} />
            ) : null}
          </View>
          <Text style={{ textAlign: "center", fontFamily: font.regular, fontSize: 14, lineHeight: 19, color: SOFT }}>
            {reward.next.left} para llegar a {reward.next.face}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** A pool of light behind the medal, so blue on blue still stands out. */
function Glow({ size }: { size: number }) {
  const id = "glow-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <Svg pointerEvents="none" width={size} height={size} viewBox="0 0 100 100" style={{ position: "absolute" }}>
      <Defs>
        <RadialGradient id={id} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#bfe0ff" stopOpacity={0.55} />
          <Stop offset="0.45" stopColor="#6db4f2" stopOpacity={0.28} />
          <Stop offset="1" stopColor="#3d8fe0" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={50} cy={50} r={50} fill={"url(#" + id + ")"} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: 16,
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.4)",
    backgroundColor: "rgba(255,255,255,0.13)",
  },
  glow: { position: "absolute", alignItems: "center", justifyContent: "center" },
  seal: {
    position: "absolute",
    right: -15,
    bottom: -15,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: WHITE,
    borderWidth: 3,
    borderColor: "#0a6fe0",
  },
});
