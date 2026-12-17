import { memo, useId } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, type DerivedValue, type SharedValue } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

// Expo web preview only: Skia isn't loaded on the web, so the mesh is a still
// picture of the same dome (white page, blues below a curved edge). The
// phone draws the real, moving one (MeshGradient.tsx).

export type MeshColor = { r: number; g: number; b: number };
export const BRAND_MESH: MeshColor[] = [];

type Props = {
  edge?: SharedValue<number>;
  curve?: number;
  bottom?: SharedValue<number> | DerivedValue<number>;
  bottomCurve?: SharedValue<number> | DerivedValue<number>;
  width: number;
  height: number;
  style?: StyleProp<ViewStyle>;
  colors?: MeshColor[];
  speed?: number;
  noise?: number;
  blur?: number;
  contrast?: number;
  animated?: boolean;
  paper?: MeshColor;
  undersampling?: number;
};

export const MeshGradient = memo(function MeshGradient({ edge, curve = 56, bottom, width, height, style }: Props) {
  // Ids unique per picture: with two screens mounted (onboarding under
  // login), a shared id would point at the hidden one's gradient.
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  // A negative edge (the onboarding's hanging blue) lifts the curve off the
  // top of the screen, so the blue fills it.
  const dome = useAnimatedStyle(() => {
    const e = edge?.value ?? 0;
    return { top: e < 0 ? e - 60 - curve : Math.max(0, e - 60) };
  });
  // A bottom edge (the onboarding): the still picture is cut off there.
  const cut = useAnimatedStyle(() => {
    const b = bottom?.value ?? -1;
    return { height: b >= 0 ? b : height };
  });
  return (
    <View style={[{ width, height, overflow: "hidden", backgroundColor: "#ffffff" }, style]} pointerEvents="none">
      <Animated.View style={[styles.cut, cut]}>
      <Animated.View style={[styles.dome, { height: height + 60 }, dome]}>
        <Svg width={width} height={height + 60}>
          <Defs>
            <LinearGradient id={"mesh-body" + id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#8dc3e8" />
              <Stop offset="0.2" stopColor="#3d8fe0" />
              <Stop offset="0.6" stopColor="#0066cc" />
              <Stop offset="1" stopColor="#0a3f9e" />
            </LinearGradient>
            <RadialGradient id={"mesh-glow" + id} cx="0.3" cy="0.35" r="0.5">
              <Stop offset="0" stopColor="#29a0ee" stopOpacity="0.9" />
              <Stop offset="1" stopColor="#29a0ee" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Path
            d={`M0 ${60 + curve} Q${width / 2} ${60 - curve} ${width} ${60 + curve} L${width} ${height + 60} L0 ${height + 60} Z`}
            fill={"url(#mesh-body" + id + ")"}
          />
          <Rect x={0} y={60} width={width} height={height} fill={"url(#mesh-glow" + id + ")"} />
        </Svg>
      </Animated.View>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  dome: { position: "absolute", left: 0, right: 0 },
  cut: { position: "absolute", top: 0, left: 0, right: 0, overflow: "hidden", borderBottomLeftRadius: 48, borderBottomRightRadius: 48 },
});
