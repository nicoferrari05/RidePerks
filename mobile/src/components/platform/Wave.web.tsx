import type { ReactNode } from "react";
import { View } from "react-native";

// Expo web (the development preview only): Skia would need CanvasKit there,
// so the new view simply replaces the old one. Phones get Wave.tsx.
export function Wave({
  revealed,
  done,
  children,
  radius = 24,
  background,
}: {
  revealed: boolean;
  done: ReactNode;
  children: ReactNode;
  radius?: number;
  background?: string;
  origin?: { x: number; y: number } | null;
  sourceFromBottom?: number;
}) {
  if (!revealed) return <View>{children}</View>;
  return <View style={{ borderRadius: radius, overflow: "hidden", backgroundColor: background }}>{done}</View>;
}
