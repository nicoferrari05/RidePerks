import { memo, useEffect, useMemo } from "react";
import { AppState, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Canvas, Fill, Shader, Skia, vec } from "@shopify/react-native-skia";
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  type DerivedValue,
  type SharedValue,
} from "react-native-reanimated";

// Reacticx "Mesh Gradient" (MIT, (c) 2026 rit3zh, github.com/rit3zh/glow-ui;
// notice in ./LICENSE), ported for RidePerks' sign-in screens:
// - a dome: above a curved edge the page stays white (`paper`), below it the
//   mesh flows, with a soft haze where they meet, like the landing's hero.
//   The edge is a pixel position the screen moves (a stage change, the
//   keyboard), and the mesh is laid out inside the dome, so all four colours
//   show wherever the edge is;
// - no film grain (at the reduced render size it read as compression on the
//   iPhone, December 7, 2026) and a lighter vignette;
// - it stops drawing while the app is in the background or `animated` is off.

export type MeshColor = { r: number; g: number; b: number };

const SHADER = Skia.RuntimeEffect.Make(`
uniform float2 resolution;
uniform float time;
uniform float noise;
uniform float blur;
uniform float contrast;
uniform float4 color1;
uniform float4 color2;
uniform float4 color3;
uniform float4 color4;
uniform float3 paper;
uniform float4 dome; // edge (0-1 of the height), curve, softness, on
uniform float4 band; // bottom edge (0-1), its curve, softness, on

float hash(float2 p) {
  float3 p3 = fract(float3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float smoothNoise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + float2(1.0, 0.0));
  float c = hash(i + float2(0.0, 1.0));
  float d = hash(i + float2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(float2 p, int octaves) {
  float value = 0.0;
  float amplitude = 0.5;
  float frequency = 1.0;
  float maxValue = 0.0;
  for (int i = 0; i < 6; i++) {
    if (i >= octaves) break;
    value += amplitude * smoothNoise(p * frequency);
    maxValue += amplitude;
    amplitude *= 0.5;
    frequency *= 2.0;
  }
  return value / maxValue;
}

float3 mod289(float3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
float2 mod289(float2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
float3 permute(float3 x) { return mod289(((x*34.0)+1.0)*x); }

float snoise(float2 v) {
  const float4 C = float4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  float2 i  = floor(v + dot(v, C.yy));
  float2 x0 = v - i + dot(i, C.xx);
  float2 i1 = (x0.x > x0.y) ? float2(1.0, 0.0) : float2(0.0, 1.0);
  float4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  float3 p = permute(permute(i.y + float3(0.0, i1.y, 1.0)) + i.x + float3(0.0, i1.x, 1.0));
  float3 m = max(0.5 - float3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
  m = m*m*m*m;
  float3 x = 2.0 * fract(p * C.www) - 1.0;
  float3 h = abs(x) - 0.5;
  float3 ox = floor(x + 0.5);
  float3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);
  float3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

float2 warp(float2 p, float t) {
  float2 q = float2(fbm(p + 0.1 * t, 4), fbm(p + float2(5.2, 1.3) + 0.12 * t, 4));
  float2 r = float2(
    fbm(p + 4.0 * q + float2(1.7, 9.2) + 0.15 * t, 4),
    fbm(p + 4.0 * q + float2(8.3, 2.8) + 0.13 * t, 4)
  );
  return p + 2.0 * r * blur;
}

float metaball(float2 uv, float2 center, float radius) {
  float d = length(uv - center);
  return radius / (d * d + 0.001);
}

half4 main(float2 fragCoord) {
  float2 uv = fragCoord / resolution;
  float t = time * 0.15;

  // The dome's edge: highest in the middle, breathing a little.
  float dx = uv.x - 0.5;
  float edge = dome.x + dome.y * dx * dx * 4.0 + 0.008 * sin(time * 0.6) * dome.w;
  float inside = smoothstep(edge - dome.z, edge + dome.z * 1.6, uv.y);
  if (dome.w < 0.5) { inside = 1.0; edge = 0.0; }

  // A bottom edge too (the onboarding, December 17, 2026): the mesh hangs
  // from the top like a drop, its middle lowest, and can wobble.
  float bottom = 1.0;
  if (band.w > 0.5) {
    bottom = band.x - band.y * dx * dx * 4.0;
    inside *= 1.0 - smoothstep(bottom - band.z * 1.6, bottom + band.z, uv.y);
  }

  // The mesh is laid out inside the dome (0 at its edge, 1 at the bottom).
  float span = max(bottom - edge, 0.2);
  float2 st = float2(uv.x, clamp((uv.y - edge + dome.z) / span, 0.0, 1.2));
  float aspect = resolution.x / (resolution.y * span);
  st.x *= aspect;

  float2 warpedUV = warp(st * 1.5, t);

  float2 p1 = float2(0.15 * aspect + 0.2 * sin(t * 0.7 + 1.0) * aspect, 0.3 + 0.25 * cos(t * 0.5 + 0.5));
  float2 p2 = float2(0.5 * aspect + 0.25 * cos(t * 0.4 + 2.0) * aspect, 0.2 + 0.2 * sin(t * 0.6 + 1.5));
  float2 p3 = float2(0.5 * aspect + 0.3 * sin(t * 0.3 + 3.0) * aspect, 0.55 + 0.25 * cos(t * 0.5 + 2.5));
  float2 p4 = float2(0.85 * aspect + 0.2 * cos(t * 0.5 + 4.0) * aspect, 0.75 + 0.2 * sin(t * 0.4 + 3.5));
  float noiseScale = 0.3 * noise;
  p1 += noiseScale * float2(snoise(p1 + t), snoise(p1.yx + t));
  p2 += noiseScale * float2(snoise(p2 + t * 1.1), snoise(p2.yx + t * 1.1));
  p3 += noiseScale * float2(snoise(p3 + t * 0.9), snoise(p3.yx + t * 0.9));
  p4 += noiseScale * float2(snoise(p4 + t * 1.2), snoise(p4.yx + t * 1.2));
  float baseRadius = 0.4 + blur * 0.3;

  float w1 = metaball(st, p1, baseRadius * 0.9);
  float w2 = metaball(st, p2, baseRadius * 1.1);
  float w3 = metaball(st, p3, baseRadius * 1.2);
  float w4 = metaball(st, p4, baseRadius * 0.85);

  float warpNoise = fbm(warpedUV * 2.0, 5) * noise * 1.5;
  w1 *= (1.0 + warpNoise * 0.5);
  w2 *= (1.0 - warpNoise * 0.3);
  w3 *= (1.0 + warpNoise * 0.4);
  w4 *= (1.0 - warpNoise * 0.2);
  float falloff = 2.0 - blur;
  w1 = pow(w1, falloff);
  w2 = pow(w2, falloff);
  w3 = pow(w3, falloff);
  w4 = pow(w4, falloff);
  float total = w1 + w2 + w3 + w4 + 0.0001;
  float3 col = (color1.rgb * w1 + color2.rgb * w2 + color3.rgb * w3 + color4.rgb * w4) / total;
  float colorVar = fbm(warpedUV * 3.0 + t * 0.5, 3) * 0.08 * noise;
  col += colorVar * (color2.rgb - color4.rgb);
  col = pow(col, float3(1.0 / (0.8 + contrast * 0.4)));
  float gray = dot(col, float3(0.299, 0.587, 0.114));
  col = mix(float3(gray), col, 1.0 + contrast * 0.15);
  float2 vignetteUV = uv * 2.0 - 1.0;
  col *= 1.0 - dot(vignetteUV, vignetteUV) * 0.06;
  col = clamp(col, 0.0, 1.0);

  return half4(mix(paper, col, inside), 1.0);
}
`);

/** The brand blues for the sign-in screens (§6 of the handoff notes). */
export const BRAND_MESH: MeshColor[] = [
  { r: 0.16, g: 0.6, b: 0.93 }, // a vivid sky blue
  { r: 0.24, g: 0.56, b: 0.88 }, // #3D8FE0, mid blue
  { r: 0.0, g: 0.4, b: 0.8 }, // #0066CC, brand blue
  { r: 0.03, g: 0.25, b: 0.62 }, // deep blue
];

type Props = {
  colors?: MeshColor[];
  speed?: number;
  noise?: number;
  blur?: number;
  contrast?: number;
  animated?: boolean;
  /** The dome's top edge, in points from the top. Leave out for a full mesh. */
  edge?: SharedValue<number>;
  /** How much lower the dome's sides sit than its middle, in points. */
  curve?: number;
  /** A bottom edge, in points from the top: the mesh ends there (-1: none). */
  bottom?: SharedValue<number> | DerivedValue<number>;
  /** How much higher the bottom edge's sides sit than its middle, in points. */
  bottomCurve?: SharedValue<number> | DerivedValue<number>;
  /** The page colour above the dome. */
  paper?: MeshColor;
  /** Render size as a share of the screen's (the mesh is soft; 0.35 is plenty). */
  undersampling?: number;
  width: number;
  height: number;
  style?: StyleProp<ViewStyle>;
};

export const MeshGradient = memo(function MeshGradient({
  colors = BRAND_MESH,
  speed = 1,
  noise = 0.6,
  blur = 0.8,
  contrast = 0.6,
  animated = true,
  edge,
  curve = 56,
  bottom,
  bottomCurve,
  paper = { r: 1, g: 1, b: 1 },
  undersampling = 0.35,
  width,
  height,
  style,
}: Props) {
  const time = useSharedValue(0);
  const fallbackEdge = useSharedValue(-1);
  const edgeValue = edge ?? fallbackEdge;
  const noBottom = useSharedValue(-1);
  const flatBottom = useSharedValue(0);
  const bottomValue = bottom ?? noBottom;
  const bottomCurveValue = bottomCurve ?? flatBottom;
  const scale = undersampling;
  // Rounded up, plus a pixel: rounded to the nearest, the scaled-up canvas
  // could fall a fraction of a point short and leave a thin white line along
  // the bottom edge (seen on the iPhone, December 9, 2026).
  const w = Math.max(1, Math.ceil(width * scale) + 1);
  const h = Math.max(1, Math.ceil(height * scale) + 1);

  const frame = useFrameCallback((info) => {
    if (info.timeSincePreviousFrame != null) time.value += (info.timeSincePreviousFrame / 1000) * speed;
  }, false);

  // Draw only while it can be seen: animated, and the app in front.
  useEffect(() => {
    frame.setActive(animated && AppState.currentState === "active");
    const sub = AppState.addEventListener("change", (s) => frame.setActive(animated && s === "active"));
    return () => sub.remove();
  }, [animated, frame]);

  const c = useMemo(() => {
    const out = [...colors];
    while (out.length < 4) out.push(BRAND_MESH[out.length]);
    return out.slice(0, 4).map((x) => [x.r, x.g, x.b, 1]);
  }, [colors]);

  const uniforms = useDerivedValue(() => {
    const e = edgeValue.value;
    const b = bottomValue.value;
    const full = h / scale;
    return {
      resolution: vec(w, h),
      time: time.value,
      noise,
      blur: Math.min(1, Math.max(0, blur)),
      contrast,
      color1: c[0],
      color2: c[1],
      color3: c[2],
      color4: c[3],
      paper: [paper.r, paper.g, paper.b],
      dome: [e / full, curve / full, 0.045, e >= 0 ? 1 : 0],
      band: [b / full, bottomCurveValue.value / full, 0.04, b >= 0 ? 1 : 0],
    };
  });

  const canvas = useAnimatedStyle(() => ({
    width: w,
    height: h,
    transform: [{ scale: 1 / scale }],
  }));

  if (!SHADER) return <View style={[{ width, height, backgroundColor: "#0066cc" }, style]} />;

  return (
    <View style={[styles.wrap, { width, height }, style]} pointerEvents="none">
      <Animated.View style={[styles.canvas, canvas]}>
        <Canvas style={StyleSheet.absoluteFill}>
          <Fill>
            <Shader source={SHADER} uniforms={uniforms} />
          </Fill>
        </Canvas>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { overflow: "hidden" },
  canvas: { position: "absolute", top: 0, left: 0, transformOrigin: "left top" },
});
