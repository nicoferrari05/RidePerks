import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { EASE_OUT, useReducedMotionPreference } from "./primitives";

// beUI Native's Number (MIT, notice in ./LICENSE): every digit rolls through
// a 0–9 column to its value, the first time one after another, later all at
// once; AnimatedNumber counts up instead. Used for the savings figures
// (Inicio, Actividad) and the onboarding's estimate.

const DIGITS = Array.from({ length: 10 }, (_, d) => d);
type Cell = { width: number; height: number };

/** Measures one tabular "0" in the text style: the cell the digits roll through. */
function useGlyphCell(style: StyleProp<TextStyle>) {
  const [cell, setCell] = useState<Cell | null>(null);
  const measurer = (
    <View style={styles.probe} pointerEvents="none">
      <Text
        style={[style, styles.tabular]}
        onLayout={({ nativeEvent: { layout } }) =>
          setCell((c) => (c?.width === layout.width && c.height === layout.height ? c : { width: layout.width, height: layout.height }))
        }
      >
        0
      </Text>
    </View>
  );
  return { cell, measurer };
}

function DigitColumn({
  digit,
  delay,
  duration,
  cell,
  style,
  reduce,
}: {
  digit: number;
  delay: number;
  duration: number;
  cell: Cell;
  style: StyleProp<TextStyle>;
  reduce: boolean;
}) {
  const offset = useSharedValue(0);
  useEffect(() => {
    const target = -digit * cell.height;
    offset.set(reduce ? target : withDelay(delay, withTiming(target, { duration, easing: EASE_OUT })));
  }, [cell.height, delay, digit, duration, offset, reduce]);
  const column = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  return (
    <View style={{ width: cell.width, height: cell.height, overflow: "hidden" }}>
      <Animated.View style={[styles.column, column]}>
        {DIGITS.map((n) => (
          <Text key={n} style={[style, styles.tabular, { height: cell.height }]}>
            {n}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

/**
 * The text (already formatted, "$1,234.50") with each digit rolling. Glyphs
 * are keyed by place from the right, so a changing digit rolls in its column
 * and a longer number grows on the left.
 */
export function NumberTicker({
  text,
  style,
  containerStyle,
  duration = 900,
  stagger = 40,
  accessibilityLabel,
}: {
  text: string;
  style: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  duration?: number;
  stagger?: number;
  accessibilityLabel?: string;
}) {
  const reduce = useReducedMotionPreference();
  const { cell, measurer } = useGlyphCell(style);
  const [entered, setEntered] = useState(false);
  const glyphs = Array.from(text, (char, i) => ({ char, id: "place-" + (text.length - 1 - i) }));

  useEffect(() => {
    if (!cell || entered) return;
    const t = setTimeout(() => setEntered(true), duration + glyphs.length * stagger);
    return () => clearTimeout(t);
  }, [cell, duration, entered, glyphs.length, stagger]);

  return (
    <View accessible accessibilityRole="text" accessibilityLabel={accessibilityLabel ?? text} style={[styles.row, containerStyle]}>
      {measurer}
      {cell ? (
        glyphs.map(({ char, id }, i) =>
          /\d/.test(char) ? (
            <DigitColumn
              key={id}
              digit={Number(char)}
              delay={entered ? 0 : i * stagger}
              duration={duration}
              cell={cell}
              style={style}
              reduce={reduce}
            />
          ) : (
            <Text key={id} style={style}>
              {char}
            </Text>
          ),
        )
      ) : (
        <Text style={[style, { opacity: 0 }]}>{text}</Text>
      )}
    </View>
  );
}

/** Counts from the last value (0 at first) to `value` on an ease-out curve. */
export function AnimatedNumber({
  value,
  format,
  style,
  duration = 1200,
  numberOfLines,
  adjustsFontSizeToFit,
}: {
  value: number;
  format: (value: number) => string;
  style: StyleProp<TextStyle>;
  duration?: number;
  numberOfLines?: number;
  adjustsFontSizeToFit?: boolean;
}) {
  const reduce = useReducedMotionPreference();
  const [display, setDisplay] = useState(reduce ? value : 0);
  const current = useRef(reduce ? value : 0);
  useEffect(() => {
    if (reduce) {
      current.current = value;
      return;
    }
    const ease = EASE_OUT.factory();
    const start = current.current;
    const startedAt = Date.now();
    let frame = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - startedAt) / duration);
      const next = start + (value - start) * ease(t);
      current.current = next;
      setDisplay(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reduce, duration, value]);
  return (
    <Text
      accessibilityLabel={format(value)}
      numberOfLines={numberOfLines}
      adjustsFontSizeToFit={adjustsFontSizeToFit}
      style={[styles.tabular, style]}
    >
      {format(reduce ? value : display)}
    </Text>
  );
}

const styles = StyleSheet.create({
  tabular: { fontVariant: ["tabular-nums"] },
  probe: { position: "absolute", left: 0, top: 0, width: 10000, flexDirection: "row", alignItems: "flex-start", opacity: 0 },
  row: { flexDirection: "row", alignItems: "center" },
  column: { position: "absolute", left: 0, right: 0, top: 0 },
});
