import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from "react-native-reanimated";
import Svg, { Path, Rect } from "react-native-svg";
import * as Haptics from "expo-haptics";
import {
  CHECK_PATH,
  DrawnPath,
  EASE_OUT,
  RollText,
  SPRING_PRESS,
  SparkBurst,
  usePressScale,
  useReducedMotionPreference,
} from "./primitives";
import { font } from "@/theme/tokens";

// beUI Native's Like Button, Star Rating and Copy Button (MIT, notice in
// ./LICENSE), in the app's look: the heart is the favorite toggle (a round
// 44-point button, the brand blue), the stars rate a use in Actividad, and
// the copy button keeps the app's pill with its label.

const HEART =
  "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z";

/**
 * The favorite heart. Saving dips it, blooms its fill from the centre and
 * throws a ring of sparks; removing drains the fill.
 */
export function FavoriteHeart({
  on,
  onToggle,
  label,
  color,
  idle,
  background,
  size = 20,
}: {
  on: boolean;
  onToggle: () => void;
  label: string;
  /** The saved colour (brand blue). */
  color: string;
  /** The outline when not saved. */
  idle: string;
  background: string;
  size?: number;
}) {
  const reduce = useReducedMotionPreference();
  const press = usePressScale(!reduce, 0.9);
  const [burst, setBurst] = useState(0);
  const fill = useSharedValue(on ? 1 : 0);
  const dip = useSharedValue(1);
  useEffect(() => {
    if (reduce) {
      fill.set(on ? 1 : 0);
      return;
    }
    fill.set(withTiming(on ? 1 : 0, { duration: on ? 320 : 180, easing: EASE_OUT }));
    if (on) {
      dip.set(0.7);
      dip.set(withSpring(1, SPRING_PRESS));
    }
  }, [dip, fill, on, reduce]);
  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: dip.value }] }));
  const fillStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, fill.value * 3), transform: [{ scale: fill.value }] }));
  return (
    <Animated.View style={press.style}>
      <Pressable
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        onPress={() => {
          if (!on && !reduce) setBurst((v) => v + 1);
          onToggle();
        }}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        accessibilityLabel={label}
        style={[styles.round, { backgroundColor: background }]}
      >
        <View style={{ width: size, height: size }}>
          <SparkBurst id={burst} color={color} distance={size * 0.95} ring ringSize={size} />
          <Animated.View style={[StyleSheet.absoluteFill, heartStyle]}>
            <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
              <Path d={HEART} stroke={on ? color : idle} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
            <Animated.View style={[StyleSheet.absoluteFill, fillStyle]}>
              <Svg width={size} height={size} viewBox="0 0 24 24">
                <Path d={HEART} fill={color} stroke={color} strokeWidth={2} strokeLinejoin="round" />
              </Svg>
            </Animated.View>
          </Animated.View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const STAR =
  "M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z";
const STAGGER = 60;
const WORDS = ["", "Mal", "Regular", "Bien", "Muy bien", "Excelente"];

type Sweep = { from: number; to: number; id: number; pop: boolean };

/**
 * Tap a star or drag across the row. A new rating sends a wave down the row:
 * each newly lit star hops and fills in turn, the chosen one pops last with
 * sparks; lowering drains right to left. A selection haptic on each star.
 */
export function StarRating({
  value,
  onChange,
  litColor,
  emptyColor,
  size = 34,
  gap = 10,
  centered = false,
}: {
  value: number;
  onChange: (value: number) => void;
  litColor: string;
  emptyColor: string;
  size?: number;
  gap?: number;
  /** In the middle of its row, the word under it too. */
  centered?: boolean;
}) {
  const max = 5;
  const reduce = useReducedMotionPreference();
  const [scrubbing, setScrubbing] = useState(false);
  const [seen, setSeen] = useState(value);
  const [sweep, setSweep] = useState<Sweep>({ from: value, to: value, id: 0, pop: false });
  if (seen !== value) {
    setSeen(value);
    setSweep((last) => ({ from: seen, to: value, id: last.id + 1, pop: !scrubbing }));
  }
  const set = (next: number) => {
    if (next === value) return;
    void Haptics.selectionAsync();
    onChange(next);
  };
  const commit = (next: number) => {
    if (next === value) setSweep((last) => ({ from: next, to: next, id: last.id + 1, pop: true }));
    else set(next);
  };
  const starAt = (x: number) => Math.max(1, Math.min(max, Math.floor((x + gap / 2) / (size + gap)) + 1));
  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd((e, ok) => {
      if (ok) commit(starAt(e.x));
    });
  const pan = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-6, 6])
    .failOffsetY([-12, 12])
    .onStart((e) => {
      setScrubbing(true);
      set(starAt(e.x));
    })
    .onUpdate((e) => set(starAt(e.x)))
    .onEnd((e) => {
      setScrubbing(false);
      commit(starAt(e.x));
    })
    .onFinalize(() => setScrubbing(false));
  const delayOf = (star: number) => {
    const { from, to } = sweep;
    if (to > from && star > from && star <= to) return (star - from - 1) * STAGGER;
    if (to < from && star > to && star <= from) return (from - star) * STAGGER;
    return 0;
  };
  return (
    <View style={{ gap: 8 }}>
      <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Calificación"
          accessibilityValue={{ min: 0, max, now: value, text: value + " de " + max + " estrellas" }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={({ nativeEvent }) => {
            if (nativeEvent.actionName === "increment") set(Math.min(max, value + 1));
            if (nativeEvent.actionName === "decrement") set(Math.max(1, value - 1));
          }}
          style={{ flexDirection: "row", alignSelf: centered ? "center" : "flex-start", gap }}
        >
          {Array.from({ length: max }, (_, i) => (
            <StarView
              key={i}
              lit={i + 1 <= value}
              delay={delayOf(i + 1)}
              sweep={sweep.id}
              pop={sweep.pop && i + 1 === sweep.to}
              size={size}
              reduce={reduce}
              litColor={litColor}
              emptyColor={emptyColor}
            />
          ))}
        </View>
      </GestureDetector>
      <View style={{ minHeight: 20, alignItems: centered ? "center" : "flex-start" }}>
        {value > 0 && <RollText text={WORDS[value]} reduce={reduce} style={{ fontFamily: font.medium, fontSize: 14, color: litColor }} />}
      </View>
    </View>
  );
}

function StarView({
  lit,
  delay,
  sweep,
  pop,
  size,
  reduce,
  litColor,
  emptyColor,
}: {
  lit: boolean;
  delay: number;
  sweep: number;
  pop: boolean;
  size: number;
  reduce: boolean;
  litColor: string;
  emptyColor: string;
}) {
  const fill = useSharedValue(lit ? 1 : 0);
  const scale = useSharedValue(1);
  const wasLit = useRef(lit);
  useEffect(() => {
    const lights = lit && !wasLit.current;
    wasLit.current = lit;
    if (reduce) {
      fill.set(lit ? 1 : 0);
      scale.set(1);
      return;
    }
    fill.set(withDelay(delay, withTiming(lit ? 1 : 0, { duration: lit ? 280 : 180, easing: EASE_OUT })));
    if (lit && (lights || pop))
      scale.set(withDelay(
        delay,
        withSequence(withTiming(pop ? 1.3 : 1.15, { duration: 110, easing: EASE_OUT }), withSpring(1, SPRING_PRESS)),
      ));
    // Plays once per sweep.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sweep, reduce]);
  const starStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const fillStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, fill.value * 3), transform: [{ scale: fill.value }] }));
  return (
    <View style={{ width: size, height: size }}>
      {/* The chosen star throws sparks once per sweep (the sweep's id). */}
      <SparkBurst id={pop && lit && !reduce ? sweep : 0} color={litColor} count={6} distance={size * 0.85} delay={delay} />
      <Animated.View style={[StyleSheet.absoluteFill, starStyle]}>
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d={STAR} fill={emptyColor} />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, fillStyle]}>
          <Svg width={size} height={size} viewBox="0 0 24 24">
            <Path d={STAR} fill={litColor} />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** Two overlapping rounded squares: the copy glyph, drawn so it can shrink away. */
function CopyGlyph({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={9} y={9} width={13} height={13} rx={2.5} />
      <Path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </Svg>
  );
}

/**
 * Copies and confirms on the button itself: the copy icon shrinks away as a
 * check scales in and draws its stroke, the label rolls to its "copied"
 * word, and after a moment it settles back.
 */
export function CopyPill({
  onCopy,
  label,
  copiedLabel,
  fg,
  bg,
  border,
  doneColor,
  style,
}: {
  onCopy: () => Promise<unknown>;
  label: string;
  copiedLabel: string;
  fg: string;
  bg: string;
  border: string;
  doneColor: string;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotionPreference();
  const press = usePressScale(!reduce, 0.96);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const swap = useSharedValue(0);
  const draw = useSharedValue(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (reduce) {
      swap.set(copied ? 1 : 0);
      draw.set(copied ? 1 : 0);
      return;
    }
    swap.set(withTiming(copied ? 1 : 0, { duration: 120, easing: EASE_OUT }));
    draw.set(copied ? withDelay(60, withTiming(1, { duration: 280, easing: EASE_OUT })) : withTiming(0, { duration: 120 }));
  }, [copied, draw, reduce, swap]);
  const copyStyle = useAnimatedStyle(() => ({ opacity: 1 - swap.value, transform: [{ scale: 1 - 0.4 * swap.value }] }));
  const checkStyle = useAnimatedStyle(() => ({ opacity: swap.value, transform: [{ scale: 0.6 + 0.4 * swap.value }] }));
  const tint = copied ? doneColor : fg;
  return (
    <Animated.View style={[press.style, style]}>
      <Pressable
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        onPress={() => {
          void onCopy().then(
            () => {
              setCopied(true);
              void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              AccessibilityInfo.announceForAccessibility(copiedLabel);
              clearTimeout(timer.current);
              timer.current = setTimeout(() => setCopied(false), 1800);
            },
            () => {},
          );
        }}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={[styles.pill, { backgroundColor: bg, borderColor: border }]}
      >
        <View style={{ width: 16, height: 16 }}>
          <Animated.View style={[styles.face, copyStyle]}>
            <CopyGlyph size={16} color={fg} />
          </Animated.View>
          <Animated.View style={[styles.face, checkStyle]}>
            <DrawnPath segments={CHECK_PATH} size={16} strokeWidth={2.6} color={doneColor} progress={draw} />
          </Animated.View>
        </View>
        <RollText text={copied ? copiedLabel : label} reduce={reduce} style={{ fontFamily: font.medium, fontSize: 14, color: tint }} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  round: { width: 44, height: 44, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  pill: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  face: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" },
});
