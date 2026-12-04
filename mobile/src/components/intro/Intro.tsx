import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import GlassIntro from "./GlassIntro";

// The intro on every cold start: the liquid-glass reveal of the RidePerks
// mark over the splash blue, then a short fade into the app. Tap to skip.
// Still on trial: set SHOW_INTRO to false to turn it off everywhere.
export const SHOW_INTRO = true;

/** The splash colour (app.json → expo-splash-screen), so the hand-off is seamless. */
const BACKGROUND = "#0066cc";
/** Never hold the app longer than this, whatever happens in the webview. */
const MAX_MS = 6000;

// The webview behind the DOM component. react-native-webview rather than
// Expo's own (@expo/dom-webview): Expo's sends props to the page with a
// native call that rejects ("Unable to find the 'DomWebView' view with tag")
// when it lands before the view is registered or after it's gone, an
// uncaught error on every cold start; this one injects without a promise.
// Kept at module scope so a re-render never re-sends it.
const DOM = {
  useExpoDOMWebView: false,
  scrollEnabled: false,
  contentInsetAdjustmentBehavior: "never",
  style: { flex: 1, backgroundColor: BACKGROUND },
} as const;

export function Intro({ onDone }: { onDone: () => void }) {
  const opacity = useSharedValue(1);
  const [leaving, setLeaving] = useState(false);
  const left = useRef(false);

  const leave = useCallback(() => {
    if (left.current) return;
    left.current = true;
    setLeaving(true);
    opacity.set(
      withTiming(0, { duration: 420, easing: Easing.bezier(0.23, 1, 0.32, 1) }, (finished) => {
        if (finished) scheduleOnRN(onDone);
      }),
    );
  }, [onDone, opacity]);

  useEffect(() => {
    const timer = setTimeout(leave, MAX_MS);
    return () => clearTimeout(timer);
  }, [leave]);

  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { backgroundColor: BACKGROUND, zIndex: 100 }, fade]}
      pointerEvents={leaving ? "none" : "auto"}
    >
      <GlassIntro
        background={BACKGROUND}
        logoColor="#ffffff"
        onEnd={async () => leave()}
        dom={DOM}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Saltar la introducción"
        onPress={leave}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}
