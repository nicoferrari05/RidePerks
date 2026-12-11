import { View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { blobGeometry } from "./geometry";

// Expo web preview only: Skia isn't loaded on the web, so the two pills move
// the same way but don't melt into each other. The phone draws the real one
// (GooeyBlobs.tsx).
export function GooeyBlobs({
  progress,
  width,
  height,
  gap,
  color,
}: {
  progress: SharedValue<number>;
  width: number;
  height: number;
  gap: number;
  color: string;
}) {
  const search = useAnimatedStyle(() => {
    const g = blobGeometry(progress.get(), width, height, gap);
    return { left: g.searchX, width: g.searchW };
  });
  const right = useAnimatedStyle(() => {
    const g = blobGeometry(progress.get(), width, height, gap);
    return { left: g.rightX, width: g.rightW };
  });
  if (width <= 0) return null;
  const pill = { position: "absolute" as const, top: 0, height, borderRadius: height / 2, backgroundColor: color };
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, height }}>
      <Animated.View style={[pill, search]} />
      <Animated.View style={[pill, right]} />
    </View>
  );
}
