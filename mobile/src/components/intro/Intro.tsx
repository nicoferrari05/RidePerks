import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import GlassIntro from "./GlassIntro";

// The intro on every cold start: the liquid-glass reveal of the RidePerks
// mark over the splash blue, then a short fade into the app. Tap to skip.
// Still on trial: set SHOW_INTRO to false to turn it off everywhere.
export const SHOW_INTRO = true;

/** The splash colour (app.json → expo-splash-screen), so the hand-off is seamless. */
const BACKGROUND = "#0066cc";
/** If the reveal hasn't started by then (the webview never loaded), leave.
 * In development the webview loads its page from Metro, which can take a few
 * seconds; a store build has it on the phone. */
const START_MS = 8000;
/** Once it plays, never hold the app longer than its length plus this. */
const SPARE_MS = 1500;

// The webview behind the DOM component. react-native-webview rather than
// Expo's own (@expo/dom-webview): Expo's sends props to the page with a
// native call that rejects ("Unable to find the 'DomWebView' view with tag")
// when it lands before the view is registered or after it's gone, an
// uncaught error on every cold start; this one injects without a promise.
// Kept at module scope so a re-render never re-sends it.
// On Android react-native-webview doesn't hand the page Expo's start-up
// object in time ("Top OS ($$EXPO_DOM_HOST_OS) is not defined", seen in the
// emulator on December 7, 2026), so the glass never drew and only the blue
// showed: Android uses Expo's own webview.
const DOM = {
  useExpoDOMWebView: Platform.OS === "android",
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

  // The safety timer counts from when the reveal really starts, so a slow
  // webview can't cut it off halfway (it used to count from mount).
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    timer.current = setTimeout(leave, START_MS);
    return () => clearTimeout(timer.current);
  }, [leave]);
  const started = useCallback(
    async (durationMs: number) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(leave, durationMs + SPARE_MS);
    },
    [leave],
  );

  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { backgroundColor: BACKGROUND, zIndex: 100 }, fade]}
      pointerEvents={leaving ? "none" : "auto"}
    >
      <GlassIntro
        background={BACKGROUND}
        logoColor="#ffffff"
        onStart={started}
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
