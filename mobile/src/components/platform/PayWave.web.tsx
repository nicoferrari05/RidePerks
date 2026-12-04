import type { ReactNode } from "react";
import { View } from "react-native";

// Expo web (the development preview only): Skia would need CanvasKit there,
// so the new view simply replaces the old one. Phones get PayWave.tsx.
export function PayWave({
  revealed,
  done,
  children,
  radius = 24,
}: {
  revealed: boolean;
  done: ReactNode;
  children: ReactNode;
  radius?: number;
  sourceFromBottom?: number;
}) {
  if (!revealed) return <View>{children}</View>;
  return <View style={{ borderRadius: radius, overflow: "hidden" }}>{done}</View>;
}
