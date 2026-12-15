import { useEffect, type ComponentType } from "react";
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import RNMaskedView, { type MaskedViewProps } from "@react-native-masked-view/masked-view";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Path } from "react-native-svg";
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

// Reacticx Verified Shine (https://reacticx.com/components/verified-shine,
// source rit3zh/glow-ui, MIT; see ./LICENSE): the verified seal with a glint
// that crosses it every few seconds. Next to a verified driver's name in both
// apps (December 9, 2026; it replaced the "Verificado" pill). Brand blue;
// the glint rests longer between passes than the original's, so a screen
// with the badge stays calm; none with reduced motion or on the web preview.

// The library's class typings predate React 19's; the component itself is fine.
const MaskedView = RNMaskedView as unknown as ComponentType<MaskedViewProps>;

const VIEW_BOX = "0 0 22 22";
const SEAL =
  "M20.396 11c-.018-.646-.215-1.275-.57-1.816-.354-.54-.852-.972-1.438-1.246.223-.607.27-1.264.14-1.897-.131-.634-.437-1.218-.882-1.687-.47-.445-1.053-.75-1.687-.882-.633-.13-1.29-.083-1.897.14-.273-.587-.704-1.086-1.245-1.44S11.647 1.62 11 1.604c-.646.017-1.273.213-1.813.568s-.969.854-1.24 1.44c-.608-.223-1.267-.272-1.902-.14-.635.13-1.22.436-1.69.882-.445.47-.749 1.055-.878 1.688-.13.633-.08 1.29.144 1.896-.587.274-1.087.705-1.443 1.245-.356.54-.555 1.17-.574 1.817.02.647.218 1.276.574 1.817.356.54.856.972 1.443 1.245-.224.606-.274 1.263-.144 1.896.13.634.433 1.218.877 1.688.47.443 1.054.747 1.687.878.633.132 1.29.084 1.897-.136.274.586.705 1.084 1.246 1.439.54.354 1.17.551 1.816.569.647-.016 1.276-.213 1.817-.567s.972-.854 1.245-1.44c.604.239 1.266.296 1.903.164.636-.132 1.22-.447 1.68-.907.46-.46.776-1.044.908-1.681s.075-1.299-.165-1.903c.586-.274 1.084-.705 1.439-1.246.354-.54.551-1.17.569-1.816z";
const CHECK = "M9.662 14.85l-3.429-3.428 1.293-1.302 2.072 2.072 4.4-4.794 1.347 1.246z";
const GLINT = ["transparent", "rgba(255,255,255,0.15)", "rgba(255,255,255,0.85)", "rgba(255,255,255,0.15)", "transparent"] as const;
/** The glint on a white seal: the brand's celeste, so it still shows. */
const GLINT_ON_WHITE = ["transparent", "rgba(141,195,232,0.2)", "rgba(141,195,232,0.9)", "rgba(141,195,232,0.2)", "transparent"] as const;

export function VerifiedShine({
  size = 20,
  color = "#0066cc",
  label = "Cuenta verificada",
  inverted = false,
  style,
}: {
  size?: number;
  color?: string;
  label?: string;
  /** On a blue background (December 16, 2026): a white seal with a check in
   * `color`, so the seal doesn't sink into the blue. */
  inverted?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const fill = inverted ? "#ffffff" : color;
  const mark = inverted ? color : "#ffffff";
  const reduce = useReducedMotion();
  const still = reduce || Platform.OS === "web";
  const progress = useSharedValue(0);
  const wave = size * 0.45;

  useEffect(() => {
    if (still) return;
    progress.set(0);
    progress.set(
      withRepeat(withDelay(2400, withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.ease) })), -1, false),
    );
    return () => cancelAnimation(progress);
  }, [still, progress]);

  const glint = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(progress.value, [0, 1], [-wave, size + wave]) }, { rotate: "18deg" }],
  }));

  const seal = (
    <Svg width={size} height={size} viewBox={VIEW_BOX}>
      <Path d={SEAL} fill={still ? fill : "#ffffff"} />
    </Svg>
  );

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={[{ width: size, height: size }, style]}>
      {still ? (
        seal
      ) : (
        <MaskedView style={StyleSheet.absoluteFill} maskElement={seal}>
          <View style={[styles.fill, { backgroundColor: fill }]}>
            <Animated.View style={[styles.wave, { width: wave, height: size * 2, top: -size / 2 }, glint]}>
              <LinearGradient colors={inverted ? GLINT_ON_WHITE : GLINT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.fill} />
            </Animated.View>
          </View>
        </MaskedView>
      )}
      <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width={size} height={size} viewBox={VIEW_BOX}>
        <Path d={CHECK} fill={mark} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: "hidden" },
  wave: { position: "absolute", left: 0 },
});
