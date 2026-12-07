import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  type CSSStyle,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { easeSnappy } from "@/theme/tokens";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const ease = Easing.bezier(...easeSnappy);

/**
 * Press feedback for every button, the web's `active:scale-[0.97]` with
 * Apple's feel (apple-design skill): it answers the instant the finger lands
 * (100ms, like `active:duration-100` on the web) and lets go with a
 * critically damped spring, no bounce. A spring starts from wherever the
 * button is, so a quick tap-and-release never jumps. Reanimated skips it
 * when the phone asks for reduced motion.
 */
export function PressScale({
  style,
  disabled,
  onPressIn,
  onPressOut,
  scaleTo = 0.97,
  ...props
}: Omit<PressableProps, "style"> & {
  /** Plain styles, plus Reanimated's CSS transitions (a chip's colour). */
  style?: StyleProp<ViewStyle | CSSStyle<ViewStyle>>;
  /** How far it gives: 0.97 for buttons, 0.985 for full-width rows (a big
   * surface shrinking 3% reads as a jump). */
  scaleTo?: number;
}) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      {...props}
      disabled={disabled}
      onPressIn={(e) => {
        scale.set(withTiming(scaleTo, { duration: 100, easing: ease }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.set(withSpring(1, { dampingRatio: 1, duration: 350 }));
        onPressOut?.(e);
      }}
      style={[style, animated]}
    />
  );
}
