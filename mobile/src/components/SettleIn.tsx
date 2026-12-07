import { useEffect, type ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { EASE_OUT } from "@/components/motion";

// Something arriving in place when it mounts: fades in and grows from
// `from` to full size. The same as an `entering` Keyframe (CHECK_IN,
// DONE_IN), but driven by a shared value, because Reanimated's layout
// animations on the web leave the view absolutely positioned when they
// start next to a Modal (the trays), which stacks it over its neighbours
// in the browser preview. On the phone both look the same.
//
// Reduced motion: only the fade.

export function SettleIn({
  children,
  from = 0.98,
  duration = 260,
  delay = 0,
  style,
}: {
  children: ReactNode;
  /** Starting scale: 0.6 for a check mark, 0.98 for a whole panel. */
  from?: number;
  duration?: number;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotion();
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withDelay(delay, withTiming(1, { duration, easing: EASE_OUT })));
  }, [progress, delay, duration]);
  const settle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: reduce ? [] : [{ scale: from + (1 - from) * progress.get() }],
  }));
  return <Animated.View style={[style, settle]}>{children}</Animated.View>;
}
