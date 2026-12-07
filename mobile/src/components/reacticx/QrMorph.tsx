// The code button that becomes the QR: "Generar mi código" is a pill; once
// the code arrives the pill itself grows into the white QR card, its label
// dropping away while the QR rises out of a circle into its rounded square.
// When the code expires or is used it folds back into the pill.
//
// Adapted from Reacticx's "QR Code" (https://reacticx.com/components/qr-code),
// MIT License, Copyright (c) 2026 rit3zh; see ./LICENSE. Changes: it opens
// on its own when the code is ready instead of on a tap; the collapsed state
// is the platform's primary button (full width, navy / white); the QR is
// drawn by react-qr-code, black on white with its quiet zone, because a
// cashier's scanner must read it at once (no styled modules); a quieter
// press (0.97, not 1.5); a spinner while the code is made; a success haptic
// when it lands; reduced motion cross-fades.

import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import QRCodeSvg from "react-qr-code";
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type WithSpringConfig,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { QrCode } from "lucide-react-native";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Reacticx's spring: firm with a small overshoot, the reward for asking.
const SPRING: WithSpringConfig = { stiffness: 135, damping: 12.5, mass: 0.5 };
const PRESS: WithSpringConfig = { stiffness: 250, damping: 30, mass: 0.5 };
const FADE = { duration: 220, easing: Easing.bezier(0.23, 1, 0.32, 1) };
const PILL = 52;
/** White around the modules: the quiet zone scanners need. */
const QUIET = 16;

export function QrMorph({
  value,
  size,
  label,
  busy,
  onPress,
}: {
  /** The code to draw; null keeps (or folds back to) the pill. */
  value: string | null;
  /** QR side in points, quiet zone not included. */
  size: number;
  label: string;
  busy: boolean;
  onPress: () => void;
}) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const progress = useSharedValue(value ? 1 : 0);
  const press = useSharedValue(0);
  const [width, setWidth] = useState(0);
  // The last code stays drawn while the card folds away.
  const [shown, setShown] = useState(value);
  if (value && value !== shown) setShown(value);

  useEffect(() => {
    progress.set(reduce ? withTiming(value ? 1 : 0, FADE) : withSpring(value ? 1 : 0, SPRING));
    if (value) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [value, reduce, progress]);

  const card = size + QUIET * 2;
  const pillWidth = Math.max(width, card);
  const box = useAnimatedStyle(() => ({
    width: interpolate(progress.get(), [0, 1], [pillWidth, card]),
    height: interpolate(progress.get(), [0, 1], [PILL, card]),
    borderRadius: interpolate(progress.get(), [0, 1], [PILL / 2, 24]),
    backgroundColor: interpolateColor(progress.get(), [0, 1], [c.accent, "#ffffff"]),
    transform: [{ scale: interpolate(press.get(), [0, 1], [1, 0.97]) }],
  }));
  const pillLabel = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.4], [1, 0], "clamp"),
    transform: reduce ? [] : [{ translateY: interpolate(progress.get(), [0, 1], [0, 60]) }],
  }));
  const code = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.5, 1], [0, 0.2, 1], "clamp"),
    borderRadius: interpolate(progress.get(), [0, 1], [card / 2, 24]),
    transform: reduce
      ? []
      : [
          { translateY: interpolate(progress.get(), [0, 1], [24, 0]) },
          // From 60%, never from nothing.
          { scale: interpolate(progress.get(), [0, 1], [0.6, 1]) },
        ],
  }));

  return (
    <View style={{ alignSelf: "stretch", alignItems: "center" }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <Animated.View style={[{ overflow: "hidden", alignItems: "center", justifyContent: "center" }, box]}>
          <Animated.View
            style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }, pillLabel]}
            pointerEvents={value ? "none" : "auto"}
          >
            <Pressable
              onPress={onPress}
              disabled={busy || Boolean(value)}
              onPressIn={() => press.set(withTiming(1, { duration: 100 }))}
              onPressOut={() => press.set(withSpring(0, PRESS))}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ busy, disabled: busy }}
              style={styles.pill}
            >
              {busy ? <ActivityIndicator size="small" color={c.accentFg} /> : <QrCode size={18} color={c.accentFg} />}
              <Text numberOfLines={1} style={{ fontFamily: font.medium, fontSize: 15, color: c.accentFg }}>
                {label}
              </Text>
            </Pressable>
          </Animated.View>
          {shown ? (
            <Animated.View
              accessible
              accessibilityRole="image"
              accessibilityLabel="Código de un solo uso para este beneficio"
              accessibilityElementsHidden={!value}
              style={[{ width: card, height: card, padding: QUIET, backgroundColor: "#ffffff" }, code]}
              pointerEvents="none"
            >
              <QRCodeSvg value={shown} size={size} level="M" />
            </Animated.View>
          ) : null}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flex: 1,
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 20,
  },
});
