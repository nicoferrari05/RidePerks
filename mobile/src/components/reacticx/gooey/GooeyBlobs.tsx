import { StyleSheet } from "react-native";
import { Canvas, Fill, Shader, Skia } from "@shopify/react-native-skia";
import { useDerivedValue, type SharedValue } from "react-native-reanimated";
import { blobGeometry, parseColor } from "./geometry";

// Reacticx "Gooey Search Tabs" shader (MIT, (c) 2026 rit3zh,
// github.com/rit3zh/glow-ui; notice in ../LICENSE): two rounded pills drawn
// as distance fields and melted together with a smooth minimum, so while the
// search grows the two shapes stretch into each other like liquid.
const EFFECT = Skia.RuntimeEffect.Make(`
uniform float2 u_resolution;
uniform float4 u_search;
uniform float4 u_right;
uniform float  u_radius;
uniform float  u_k;
uniform float3 u_color;

float sdRoundRect(float2 p, float2 b, float r) {
  float2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

half4 main(float2 fragcoord) {
  float2 cA = float2(u_search.x + u_search.z * 0.5, u_search.y + u_search.w * 0.5);
  float2 hA = float2(u_search.z * 0.5, u_search.w * 0.5);
  float2 cB = float2(u_right.x + u_right.z * 0.5, u_right.y + u_right.w * 0.5);
  float2 hB = float2(u_right.z * 0.5, u_right.w * 0.5);
  float rA = min(u_radius, min(hA.x, hA.y));
  float rB = min(u_radius, min(hB.x, hB.y));
  float d = smin(sdRoundRect(fragcoord - cA, hA, rA), sdRoundRect(fragcoord - cB, hB, rB), max(u_k, 0.0001));
  float a = 1.0 - smoothstep(-0.75, 0.75, d);
  return half4(u_color * a, a);
}
`);

/** Vertical room around the pills so the melt's bulge isn't cut off. */
const PAD = 8;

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
  const rgb = parseColor(color);
  const uniforms = useDerivedValue(() => {
    const g = blobGeometry(progress.get(), width, height, gap);
    return {
      u_resolution: [width, height + PAD * 2],
      u_search: [g.searchX, PAD, g.searchW, height],
      u_right: [g.rightX, PAD, g.rightW, height],
      u_radius: height / 2,
      u_k: 17,
      u_color: rgb,
    };
  }, [width, height, gap, rgb[0], rgb[1], rgb[2]]);
  if (!EFFECT || width <= 0) return null;
  return (
    <Canvas pointerEvents="none" style={[StyleSheet.absoluteFill, { top: -PAD, bottom: -PAD }]}>
      <Fill>
        <Shader source={EFFECT} uniforms={uniforms} />
      </Fill>
    </Canvas>
  );
}
