import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, type ColorValue, StyleSheet, Text, View, type StyleProp, type TextStyle } from "react-native";
import Animated, {
  Easing,
  interpolate,
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";

// beUI Native's shared pieces (MIT, notice in ./LICENSE), with React Native
// styles instead of Uniwind classes: the motion values, press feedback,
// presence, rolling text, the spark burst and the drawn check.

export const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

export const SPRING_PRESS = { stiffness: 500, damping: 30, mass: 0.6, reduceMotion: ReduceMotion.System } as const;
export const SPRING_SWAP = { stiffness: 460, damping: 30, mass: 0.55, reduceMotion: ReduceMotion.System } as const;

/** Reanimated gives the first value at once; the system event keeps it current. */
export function useReducedMotionPreference() {
  const initial = useReducedMotion();
  const [reduced, setReduced] = useState(initial);
  useEffect(() => {
    let active = true;
    let heard = false;
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", (value) => {
      heard = true;
      setReduced(value);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active && !heard) setReduced(value);
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

/** The control sinks to `pressed` while held and springs back on release. */
export function usePressScale(enabled: boolean, pressed = 0.94) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return {
    style,
    onPressIn: () => {
      if (enabled) scale.set(withSpring(pressed, SPRING_PRESS));
    },
    onPressOut: () => {
      scale.set(withSpring(1, SPRING_PRESS));
    },
  };
}

type PresenceItem<T> = { key: string; value: T; appear: boolean; exiting: boolean };

/** Keeps replaced items mounted while they animate out, like AnimatePresence. */
export function usePresence<T>(key: string | null, value: T, exitDuration: (value: T) => number) {
  const [items, setItems] = useState<PresenceItem<T>[]>(() =>
    key === null ? [] : [{ key, value, appear: false, exiting: false }],
  );
  const [currentKey, setCurrentKey] = useState(key);
  const exitRef = useRef(exitDuration);
  useEffect(() => {
    exitRef.current = exitDuration;
  });

  if (key !== currentKey) {
    setCurrentKey(key);
    setItems((previous) => {
      const next = previous.map((item) =>
        item.key === key ? { ...item, value, exiting: false } : { ...item, exiting: true },
      );
      if (key !== null && !previous.some((item) => item.key === key))
        next.push({ key, value, appear: true, exiting: false });
      return next;
    });
  }

  const exitingKeys = items
    .filter((item) => item.exiting)
    .map((item) => item.key)
    .join("\n");

  useEffect(() => {
    if (!exitingKeys) return;
    const timers = items
      .filter((item) => item.exiting)
      .map((item) =>
        setTimeout(() => {
          setItems((previous) => previous.filter((c) => !(c.key === item.key && c.exiting)));
        }, exitRef.current(item.value)),
      );
    return () => {
      for (const t of timers) clearTimeout(t);
    };
    // Restart the timers only when the set of exiting items changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exitingKeys]);

  return items;
}

const ROLL_EXIT = { duration: 140, easing: EASE_OUT };

function RollLayer({
  text,
  appear,
  exiting,
  reduce,
  height,
  style,
  sign,
}: {
  text: string;
  appear: boolean;
  exiting: boolean;
  reduce: boolean;
  height: number;
  style: StyleProp<TextStyle>;
  sign: number;
}) {
  const progress = useSharedValue(appear && !reduce ? 0 : 1);
  useEffect(() => {
    if (reduce) {
      progress.set(exiting ? 2 : 1);
      return;
    }
    progress.set(exiting ? withTiming(2, ROLL_EXIT) : withSpring(1, SPRING_SWAP));
  }, [exiting, progress, reduce]);
  const animated = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: Math.max(0, Math.min(1, p <= 1 ? p : 2 - p)),
      transform: [{ translateY: (1 - p) * height * 0.9 * sign }],
    };
  }, [height, sign]);
  return (
    <Animated.View style={[styles.rollLayer, animated]}>
      <Text numberOfLines={1} style={style}>
        {text}
      </Text>
    </Animated.View>
  );
}

/** Text that rolls up when it changes: the new line rises as the old one leaves. */
export function RollText({
  text,
  style,
  reduce,
  direction = "up",
}: {
  text: string;
  style: StyleProp<TextStyle>;
  reduce: boolean;
  direction?: "up" | "down";
}) {
  const [height, setHeight] = useState(16);
  const items = usePresence(text, text, () => (reduce ? 0 : ROLL_EXIT.duration + 40));
  return (
    <View style={styles.rollSlot}>
      <Text numberOfLines={1} style={[style, styles.sizer]} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
        {text}
      </Text>
      {items.map((item) => (
        <RollLayer
          key={item.key}
          text={item.value}
          appear={item.appear}
          exiting={item.exiting}
          reduce={reduce}
          height={height}
          style={style}
          sign={direction === "down" ? -1 : 1}
        />
      ))}
    </View>
  );
}

/** A ring of sparks thrown out from the centre of its parent. Each new id plays once; 0 plays nothing. */
export function SparkBurst({ id, ...props }: SparkProps & { id: number }) {
  if (id === 0) return null;
  return <Burst key={id} {...props} />;
}

type SparkProps = {
  color: ColorValue;
  count?: number;
  distance: number;
  ring?: boolean;
  ringSize?: number;
  delay?: number;
};

function Burst({ color, count = 8, distance, ring = false, ringSize = distance, delay = 0 }: SparkProps) {
  const progress = useSharedValue(0);
  const ringProgress = useSharedValue(0);
  useEffect(() => {
    progress.set(withDelay(delay, withTiming(1, { duration: 420, easing: EASE_OUT })));
    ringProgress.set(withDelay(delay, withTiming(1, { duration: 400, easing: EASE_OUT })));
  }, [delay, progress, ringProgress]);
  const ringStyle = useAnimatedStyle(() => ({
    opacity: ringProgress.value === 0 ? 0 : 1 - ringProgress.value,
    transform: [{ scale: 0.3 + 1.6 * ringProgress.value }],
  }));
  return (
    <View pointerEvents="none" style={styles.burst}>
      {ring ? (
        <Animated.View
          style={[
            styles.ring,
            { width: ringSize, height: ringSize, borderRadius: ringSize / 2, borderColor: color },
            ringStyle,
          ]}
        />
      ) : null}
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
        const far = i % 2 === 0;
        const reach = far ? distance : distance * 0.7;
        return (
          <Spark
            key={i}
            progress={progress}
            x={Math.cos(angle) * reach}
            y={Math.sin(angle) * reach}
            size={far ? 4 : 3}
            lag={far ? 0 : 0.08}
            color={color}
          />
        );
      })}
    </View>
  );
}

function Spark({
  progress,
  x,
  y,
  size,
  lag,
  color,
}: {
  progress: SharedValue<number>;
  x: number;
  y: number;
  size: number;
  lag: number;
  color: ColorValue;
}) {
  const style = useAnimatedStyle(() => {
    const p = interpolate(progress.value, [lag, 1], [0, 1], "clamp");
    return {
      opacity: interpolate(p, [0, 0.25, 1], [0, 1, 0]),
      transform: [{ translateX: x * p }, { translateY: y * p }],
    };
  });
  return (
    <Animated.View
      style={[
        styles.spark,
        { width: size, height: size, borderRadius: size / 2, marginLeft: -size / 2, marginTop: -size / 2, backgroundColor: color },
        style,
      ]}
    />
  );
}

/** A straight line in a square viewBox: [x1, y1, x2, y2]. */
export type PathSegment = [number, number, number, number];
const segLength = ([x1, y1, x2, y2]: PathSegment) => Math.hypot(x2 - x1, y2 - y1);

/** Draws a polyline on with rotated Views (a check that draws itself). */
export function DrawnPath({
  segments,
  size,
  strokeWidth,
  color,
  progress,
}: {
  segments: PathSegment[];
  size: number;
  strokeWidth: number;
  color: ColorValue;
  progress: SharedValue<number>;
}) {
  const unit = size / 24;
  const stroke = strokeWidth * unit;
  const total = segments.reduce((sum, s) => sum + segLength(s), 0);
  // Where each segment starts and ends along the whole line (0 to 1).
  const ends = segments.map((_, i) => segments.slice(0, i + 1).reduce((sum, s) => sum + segLength(s), 0) / total);
  return (
    <View style={{ width: size, height: size }}>
      {segments.map((segment, i) => {
        return (
          <Stroke
            key={segment.join()}
            segment={segment}
            unit={unit}
            stroke={stroke}
            from={i === 0 ? 0 : ends[i - 1]}
            to={ends[i]}
            progress={progress}
            color={color}
          />
        );
      })}
    </View>
  );
}

function Stroke({
  segment,
  unit,
  stroke,
  from,
  to,
  progress,
  color,
}: {
  segment: PathSegment;
  unit: number;
  stroke: number;
  from: number;
  to: number;
  progress: SharedValue<number>;
  color: ColorValue;
}) {
  const [x1, y1, x2, y2] = segment;
  const full = segLength(segment) * unit;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const animated = useAnimatedStyle(() => {
    const drawn = interpolate(progress.value, [from, to], [0, 1], "clamp");
    return { opacity: drawn > 0 ? 1 : 0, width: stroke + full * drawn };
  });
  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          left: x1 * unit - stroke / 2,
          top: y1 * unit - stroke / 2,
          height: stroke,
          borderRadius: stroke / 2,
          backgroundColor: color,
          transformOrigin: [stroke / 2, stroke / 2, 0],
          transform: [{ rotate: `${angle}rad` }],
        },
        animated,
      ]}
    />
  );
}

export const CHECK_PATH: PathSegment[] = [
  [5, 12.5, 9.5, 17],
  [9.5, 17, 19, 7],
];

const styles = StyleSheet.create({
  rollSlot: { overflow: "hidden", flexShrink: 1, minWidth: 0 },
  sizer: { opacity: 0 },
  rollLayer: { position: "absolute", left: 0, right: 0, top: 0 },
  burst: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  ring: { position: "absolute", borderWidth: 2 },
  spark: { position: "absolute", left: "50%", top: "50%" },
});
