import { useEffect, useRef } from "react";
import Animated, {
  Easing,
  interpolate,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { G, Path } from "react-native-svg";

// Reacticx "Check Box" (MIT, (c) 2026 rit3zh, github.com/rit3zh/glow-ui;
// notice in ./LICENSE), adapted: the squircle fills with the colour and the
// tick draws itself along its stroke (and undraws when unticked), with a
// small spring on the tick. The tick's length is fixed (33.94 in the 64-unit
// box), so it needs no measuring and works the same on the web.

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedG = Animated.createAnimatedComponent(G);

const BOX =
  "M24 0.5H40C48.5809 0.5 54.4147 2.18067 58.117 5.88299C61.8193 9.58532 63.5 15.4191 63.5 24V40C63.5 48.5809 61.8193 54.4147 58.117 58.117C54.4147 61.8193 48.5809 63.5 40 63.5H24C15.4191 63.5 9.58532 61.8193 5.88299 58.117C2.18067 54.4147 0.5 48.5809 0.5 40V24C0.5 15.4191 2.18067 9.58532 5.88299 5.88299C9.58532 2.18067 15.4191 0.5 24 0.5Z";
const TICK = "M20 32L28 40L44 24";
const TICK_LENGTH = 33.95;

export function CheckBox({
  checked,
  size = 22,
  color,
  tickColor,
  borderColor,
}: {
  checked: boolean;
  size?: number;
  /** The fill once ticked. */
  color: string;
  tickColor: string;
  /** The outline while empty. */
  borderColor: string;
}) {
  const reduce = useReducedMotion();
  const draw = useSharedValue(checked ? 1 : 0);
  const pop = useSharedValue(1);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduce) {
      draw.set(checked ? 1 : 0);
      return;
    }
    draw.set(
      withTiming(checked ? 1 : 0, {
        duration: checked ? 300 : 220,
        easing: checked ? Easing.bezier(0.4, 0, 0.2, 1) : Easing.bezier(0.4, 0, 0.6, 1),
      }),
    );
    if (checked) {
      pop.set(0.6);
      pop.set(withSpring(1, { damping: 10, stiffness: 150, mass: 0.5 }));
    }
  }, [checked, reduce, draw, pop]);

  const fill = useAnimatedProps(() => ({
    fillOpacity: interpolate(draw.get(), [0, 0.5], [0, 1], "clamp"),
    strokeOpacity: interpolate(draw.get(), [0, 0.5], [1, 0], "clamp"),
  }));
  const tick = useAnimatedProps(() => ({
    strokeDashoffset: TICK_LENGTH * (1 - Easing.bezierFn(0.37, 0, 0.63, 1)(draw.get())),
  }));
  const scale = useAnimatedProps(() => {
    const s = interpolate(pop.get(), [0, 1], [0.8, 1]);
    return { transform: [{ translateX: 32 }, { translateY: 32 }, { scale: s }, { translateX: -32 }, { translateY: -32 }] };
  });

  return (
    <Svg width={size} height={size} viewBox="-2 -2 68 68">
      <AnimatedPath d={BOX} fill={color} stroke={borderColor} strokeWidth={5} animatedProps={fill} />
      <AnimatedG animatedProps={scale}>
        <AnimatedPath
          d={TICK}
          fill="none"
          stroke={tickColor}
          strokeWidth={7}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={TICK_LENGTH}
          animatedProps={tick}
        />
      </AnimatedG>
    </Svg>
  );
}
