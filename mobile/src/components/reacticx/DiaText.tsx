import { useEffect, useMemo, useState, type ComponentType } from "react";
import { Platform, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import RNMaskedView, { type MaskedViewProps } from "@react-native-masked-view/masked-view";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

// Reacticx Dia Text (https://reacticx.com/components/dia-text, source
// rit3zh/glow-ui, MIT; see ./LICENSE): a band of colour sweeps across the
// text and leaves it in its own colour, like the Dia browser's wordmark.
// Ported for the sign-in headline (December 9, 2026): one text that may wrap
// onto two lines (the original is one line), played once, no word swapping.
// Plain text with reduced motion and in the Expo web preview.

// The library's class typings predate React 19's; the component itself is fine.
const MaskedView = RNMaskedView as unknown as ComponentType<MaskedViewProps>;

/** The original's colours, its blue swapped for a light one that shows on the brand blue. */
const SWEEP = ["#e7a3ff", "#ff7a59", "#ffc53d", "#e1e1fe", "#7fd1ff"];

function sweepGradient(width: number, band: number, colors: string[], base: string) {
  const total = width * 2 + band;
  const start = width / total;
  const end = (width + band) / total;
  const out = [base, base];
  const at = [0, start];
  colors.forEach((color, i) => {
    out.push(color);
    at.push(start + (i / (colors.length - 1)) * (end - start));
  });
  out.push("transparent", "transparent");
  at.push(end, 1);
  return { colors: out, locations: at };
}

export function DiaText({
  text,
  baseColor,
  textStyle,
  style,
  duration = 1500,
  delay = 150,
  bandRatio = 0.6,
  sweepColors = SWEEP,
}: {
  text: string;
  /** The colour the text settles in. */
  baseColor: string;
  textStyle?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
  duration?: number;
  delay?: number;
  /** The band's width, as a share of the text's. */
  bandRatio?: number;
  sweepColors?: string[];
}) {
  const reduce = useReducedMotion();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const progress = useSharedValue(0);
  const band = size.w * bandRatio;
  const ready = size.w > 0;
  const plain = reduce || Platform.OS === "web";

  const gradient = useMemo(
    () => sweepGradient(size.w, band, sweepColors, baseColor),
    [size.w, band, sweepColors, baseColor],
  );

  useEffect(() => {
    if (!ready || plain) return;
    progress.set(0);
    progress.set(withDelay(delay, withTiming(1, { duration, easing: Easing.inOut(Easing.cubic) })));
  }, [ready, plain, text, delay, duration, progress]);

  const strip = useAnimatedStyle(() => ({
    transform: [{ translateX: -(size.w + band) * (1 - progress.value) }],
  }));

  if (plain)
    return (
      <Text style={[textStyle, { color: baseColor }]} accessibilityRole="header">
        {text}
      </Text>
    );

  return (
    <View style={style}>
      {/* Sets the size (and is what screen readers read); the sweep draws over it. */}
      <Text
        accessibilityRole="header"
        style={[textStyle, styles.sizer]}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          setSize((prev) =>
            Math.abs(prev.w - width) < 0.5 && Math.abs(prev.h - height) < 0.5 ? prev : { w: width, h: height },
          );
        }}
      >
        {text}
      </Text>
      {ready ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants">
          <MaskedView
            style={{ width: size.w, height: size.h }}
            maskElement={<Text style={[textStyle, styles.mask, { width: size.w }]}>{text}</Text>}
          >
            <Animated.View style={[{ width: size.w * 2 + band, height: size.h }, strip]}>
              <LinearGradient
                colors={gradient.colors as [string, string, ...string[]]}
                locations={gradient.locations as [number, number, ...number[]]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          </MaskedView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sizer: { opacity: 0 },
  mask: { color: "#000000", backgroundColor: "transparent" },
});
