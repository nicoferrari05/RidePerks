import type { ReactNode } from "react";
import { Platform, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { Easing, Keyframe } from "react-native-reanimated";

/**
 * The sign-in screens' entrance (`.animate-element` on the web): fade in and
 * rise 10px, staggered by `delay`. 450ms on a strong ease-out, so content is
 * readable almost at once and settles softly (Apple keeps UI motion short).
 * Skipped when the phone asks for reduced motion (Reanimated follows the
 * system setting).
 */
export function Enter({
  delay = 0,
  style,
  children,
}: {
  delay?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  // Expo web preview only: Reanimated leaves entering views absolutely
  // positioned there (they overlap their neighbours, and the sign-in dome
  // measured empty), so the preview skips the entrance.
  if (Platform.OS === "web") return <View style={style}>{children}</View>;
  const entering = new Keyframe({
    0: { opacity: 0, transform: [{ translateY: 10 }] },
    100: {
      opacity: 1,
      transform: [{ translateY: 0 }],
      easing: Easing.bezier(0.22, 1, 0.36, 1),
    },
  })
    .duration(450)
    .delay(delay);
  return (
    <Animated.View entering={entering} style={style}>
      {children}
    </Animated.View>
  );
}
