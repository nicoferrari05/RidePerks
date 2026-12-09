import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet } from "react-native";
import { Image } from "expo-image";
import * as SplashScreen from "expo-splash-screen";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { LiquidMetal } from "@/components/reacticx/liquid-metal/LiquidMetal";

// The start-up screen (December 9, 2026; replaced the longer liquid-glass
// reveal): about 1.8 seconds (first one, then lengthened at the user's
// request so the metal can be seen). The splash's own blue and
// "rp" mark stay put while the mark turns to flowing liquid metal (Reacticx
// Liquid Metal), swells a touch, then opens into the app. With reduced
// motion it simply fades. SHOW_INTRO false turns it off everywhere.
export const SHOW_INTRO = true;

/** The splash colour (app.json → expo-splash-screen), for a seamless hand-off. */
const BACKGROUND = "#0066cc";
/** The splash image's size (app.json `imageWidth`): the mark lands on it exactly. */
const SIZE = 200;
const MARK = require("../../../assets/images/splash-icon.png");

/** How long the metal flows, then how long the mark takes to open up. */
const FLOW_MS = 1450;
const OPEN_MS = 360;
/** Longest wait for the shader before going on without it. */
const WAIT_MS = 450;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const EASE_IN_OUT = Easing.bezier(0.65, 0, 0.35, 1);

export function Intro({ onDone }: { onDone: () => void }) {
  const reduce = useReducedMotion();
  const veil = useSharedValue(1);
  const metal = useSharedValue(0);
  const scale = useSharedValue(1);
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState(false);
  const started = useRef(false);

  // The native splash goes once this screen's mark is on (it sits exactly
  // where the splash's is), or after a moment anyway.
  useEffect(() => {
    if (shown) void SplashScreen.hideAsync();
    const id = setTimeout(() => void SplashScreen.hideAsync(), 400);
    return () => clearTimeout(id);
  }, [shown]);

  const play = useCallback(() => {
    if (started.current) return;
    started.current = true;
    const done = (finished?: boolean) => {
      "worklet";
      if (finished) scheduleOnRN(onDone);
    };
    if (reduce) {
      veil.set(withDelay(250, withTiming(0, { duration: 250 }, done)));
      return;
    }
    // 0–250 ms: the metal comes up over the plain mark. To 1450 ms: it flows
    // while the mark swells 6%. Then the mark opens up and the blue lifts
    // (about 1.8 s in all).
    metal.set(withTiming(1, { duration: 250, easing: EASE_OUT }));
    scale.set(
      withSequence(
        withTiming(1.06, { duration: FLOW_MS, easing: EASE_IN_OUT }),
        withTiming(1.7, { duration: OPEN_MS, easing: Easing.bezier(0.5, 0, 0.75, 0) }),
      ),
    );
    veil.set(withDelay(FLOW_MS, withTiming(0, { duration: OPEN_MS, easing: EASE_OUT }, done)));
  }, [reduce, onDone, metal, scale, veil]);

  // Start once the mark shows and the shader has it, or after a short wait.
  useEffect(() => {
    if (!shown) return;
    if (ready || reduce) play();
    const id = setTimeout(play, WAIT_MS);
    return () => clearTimeout(id);
  }, [shown, ready, reduce, play]);

  // Never hold the app if the mark never reports it's on screen.
  useEffect(() => {
    const id = setTimeout(play, WAIT_MS * 2);
    return () => clearTimeout(id);
  }, [play]);

  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.get() }));
  const markStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const metalStyle = useAnimatedStyle(() => ({ opacity: metal.get() }));

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.veil, veilStyle]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View style={[styles.mark, markStyle]}>
        <Image source={MARK} style={StyleSheet.absoluteFill} contentFit="contain" onDisplay={() => setShown(true)} />
        {!reduce && (
          <Animated.View style={[StyleSheet.absoluteFill, metalStyle]}>
            <LiquidMetal
              source={MARK}
              size={SIZE}
              lightColor="#ffffff"
              darkColor="#2a5a9c"
              speed={0.6}
              startAt={0.1}
              rotation={35}
              onReady={() => setReady(true)}
            />
          </Animated.View>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  veil: { backgroundColor: BACKGROUND, zIndex: 100, alignItems: "center", justifyContent: "center" },
  mark: { width: SIZE, height: SIZE },
});
