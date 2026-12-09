import { useEffect } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

// Expo web preview only: no Skia there, so the start-up screen shows the
// plain mark it draws underneath anyway. The phone plays the real shader.
export function LiquidMetal({
  size,
  onReady,
  style,
}: {
  size: number;
  onReady?: () => void;
  style?: StyleProp<ViewStyle>;
  [key: string]: unknown;
}) {
  useEffect(() => {
    onReady?.();
  }, [onReady]);
  return <View style={[{ width: size, height: size }, style]} />;
}
