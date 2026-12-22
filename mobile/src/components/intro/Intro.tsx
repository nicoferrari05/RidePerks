import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, StyleSheet } from "react-native";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { IS_BUSINESS_APP } from "@/lib/variant";

// The start-up screen (December 21, 2026, the user's request; it replaced
// the liquid metal symbol): the social share image, upright.
//  * iPhone: the phone's own first picture is already this screen, and here
//    it's the same file (plugins/with-start-up-picture.js): nothing appears
//    or moves, it stays a moment and lifts into the app. Waves and logo are
//    ONE image on purpose: the logo must never show alone, not even while a
//    picture loads (the user, December 21, 2026).
//  * Android draws that first picture itself, plain blue with the logo: the
//    waves come up behind it here, and then the screen lifts.
// With reduced motion nothing scales: only the fades stay (left to the
// system, the screen would vanish at once).
// SHOW_INTRO false turns it off everywhere.
// The pictures are made by artifacts/splash-assets.py.
export const SHOW_INTRO = true;

/** The splash colour (app.json → expo-splash-screen), for a seamless hand-off. */
const BACKGROUND = "#007ffa";
const WAVES = require("../../../assets/images/intro-waves.jpg");
const LOCKUP = IS_BUSINESS_APP
  ? require("../../../assets/images/splash-lockup-comercios.png")
  : require("../../../assets/images/splash-lockup.png");
/** iPhone: waves and logo in one picture. */
const WHOLE = IS_BUSINESS_APP
  ? require("../../../assets/images/start-up-comercios.jpg")
  : require("../../../assets/images/start-up.jpg");
/** Width over height of each lockup file. */
const RATIO = IS_BUSINESS_APP ? 999 / 256 : 999 / 180;

const WIDTH = 232;
/** The splash's own logo width (`imageWidth` in app.json): Android 12 and up
 * cuts it to a circle, so there it's drawn smaller and grows to WIDTH here. */
const SPLASH_WIDTH = Platform.OS === "android" ? 176 : WIDTH;

/** The phone's first picture is already the whole screen. */
const ONE_PICTURE = Platform.OS === "ios";
const WAVES_MS = 420;
/** When the screen starts to lift, and how long that takes. With nothing
 * left to appear, a shorter wait is enough. */
const HOLD_MS = ONE_PICTURE ? 600 : 900;
const LIFT_MS = 320;
/** Longest wait for the picture before going on without it. */
const WAIT_MS = 900;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const FADE = { easing: EASE_OUT, reduceMotion: ReduceMotion.Never };

export function Intro({ onDone }: { onDone: () => void }) {
  const reduce = useReducedMotion();
  const veil = useSharedValue(1);
  const waves = useSharedValue(0);
  const scale = useSharedValue(reduce ? 1 : SPLASH_WIDTH / WIDTH);
  // On Android the logo, on iPhone the whole picture.
  const [shown, setShown] = useState(false);
  const started = useRef(false);

  // The native splash goes once everything it shows is drawn here, in the
  // same place, or after a moment anyway.
  useEffect(() => {
    if (shown) void SplashScreen.hideAsync();
    const id = setTimeout(() => void SplashScreen.hideAsync(), WAIT_MS);
    return () => clearTimeout(id);
  }, [shown]);

  const play = useCallback(() => {
    if (started.current) return;
    started.current = true;
    const done = (finished?: boolean) => {
      "worklet";
      if (finished) scheduleOnRN(onDone);
    };
    scale.set(withTiming(1, { duration: 520, easing: EASE_OUT }));
    veil.set(withDelay(HOLD_MS, withTiming(0, { duration: LIFT_MS, ...FADE }, done), ReduceMotion.Never));
  }, [onDone, scale, veil]);

  // Start once that is drawn. Never hold the app if it doesn't say so.
  useEffect(() => {
    if (shown) play();
    const id = setTimeout(play, WAIT_MS);
    return () => clearTimeout(id);
  }, [shown, play]);

  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.get() }));
  const wavesStyle = useAnimatedStyle(() => ({ opacity: waves.get() }));
  const logoStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.veil, veilStyle]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {/* White clock and battery over the blue, whatever screen is behind. */}
      <StatusBar style="light" />
      {ONE_PICTURE ? (
        <Image source={WHOLE} style={StyleSheet.absoluteFill} contentFit="cover" onDisplay={() => setShown(true)} />
      ) : (
        <>
          <Animated.View style={[StyleSheet.absoluteFill, wavesStyle]}>
            <Image
              source={WAVES}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              onDisplay={() => waves.set(withTiming(1, { duration: WAVES_MS, ...FADE }))}
            />
          </Animated.View>
          <Animated.View style={[styles.logo, logoStyle]}>
            <Image source={LOCKUP} style={StyleSheet.absoluteFill} contentFit="contain" onDisplay={() => setShown(true)} />
          </Animated.View>
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  veil: { backgroundColor: BACKGROUND, zIndex: 100, alignItems: "center", justifyContent: "center" },
  logo: { width: WIDTH, height: WIDTH / RATIO },
});
