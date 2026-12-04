import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import {
  Canvas,
  Fill,
  Group,
  ImageShader,
  Shader,
  Skia,
  makeImageFromView,
  rect,
  rrect,
  type SkImage,
} from "@shopify/react-native-skia";
import { Easing, useDerivedValue, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

// A wave that carries one view into another, for the rare moments worth
// celebrating (Recompensas: points exchanged for free days). The web does
// the same with distortion-waves (components/platform/Wave.tsx); native
// screens aren't DOM, so here both views are pictured with Skia
// (makeImageFromView) and a shader of our own runs the wave between them:
// a front that leaves the button just pressed, a lens that swells the
// picture as it passes, a little colour fringing, and a rim in the brand
// blues. Kept off frequent actions: a payment confirms plainly.
//
// When `revealed` turns true: the new view is laid out (hidden behind the
// old one), both are pictured, the wave plays, then the new view stays as
// a normal, tappable view. With reduced motion, or if a picture fails, the
// new view simply replaces the old one.

/** How long the front takes to cross the card: slow enough to be seen
 * (about the web's own wave, which crosses in ~2.3 s and settles by ~3.6). */
const DURATION = 2600;

// Brand values (BLUE #0066CC, MID #3D8FE0, SKY #8DC3E8): a new brand book
// changes them here and in Wave.tsx on the web.
const WAVE = Skia.RuntimeEffect.Make(`
uniform shader uFrom;
uniform shader uTo;
uniform float2 uSize;
uniform float2 uOrigin;
uniform float uProgress;

const half3 BLUE = half3(0.0, 0.4, 0.8);
const half3 MID = half3(0.239, 0.561, 0.878);
const half3 SKY = half3(0.553, 0.765, 0.91);

half3 palette(float t) {
  t = fract(t);
  if (t < 0.3333) return mix(BLUE, MID, t * 3.0);
  if (t < 0.6667) return mix(MID, SKY, (t - 0.3333) * 3.0);
  return mix(SKY, BLUE, (t - 0.6667) * 3.0);
}

half4 main(float2 p) {
  float2 far = max(uOrigin, uSize - uOrigin);
  float reach = length(far) + 140.0;
  float front = uProgress * reach;
  float2 v = p - uOrigin;
  float d = length(v);
  float2 dir = d > 0.5 ? v / d : float2(0.0, -1.0);
  // x < 0 behind the front (new view), x > 0 ahead of it (old view).
  float x = (d - front) / 90.0;
  float fade = 1.0 - smoothstep(0.82, 1.0, uProgress);
  float lens = exp(-x * x * 2.5) * fade;
  float2 q = p - dir * (40.0 * lens);
  float ab = 7.0 * lens;
  float inside = smoothstep(0.25, -0.25, x);
  half4 c = mix(uFrom.eval(q), uTo.eval(q), inside);
  c.r = mix(uFrom.eval(q + dir * ab).r, uTo.eval(q + dir * ab).r, inside);
  c.b = mix(uFrom.eval(q - dir * ab).b, uTo.eval(q - dir * ab).b, inside);
  float rim = exp(-x * x * 9.0) * fade;
  half3 tint = palette(atan(dir.y, dir.x) / 6.28318 + uProgress * 0.5);
  float trail = (x < 0.0 ? exp(x * 1.1) : 0.0) * 0.2 * fade;
  half3 rgb = mix(c.rgb, BLUE, trail);
  rgb = mix(rgb, tint, 0.55 * rim);
  rgb = mix(rgb, half3(1.0), 0.22 * exp(-x * x * 30.0) * fade);
  return half4(clamp(rgb, 0.0, 1.0), 1.0);
}
`)!;

type Phase = "idle" | "capturing" | "playing" | "done";

export function Wave({
  revealed,
  done,
  children,
  radius = 24,
  background,
  origin,
  sourceFromBottom = 46,
}: {
  /** True once the moment happens: the wave plays toward `done`. */
  revealed: boolean;
  /** The view the wave leaves behind (shown at the old view's height). */
  done: ReactNode;
  /** The view the wave passes over. */
  children: ReactNode;
  /** The views' corner radius, so the wave keeps their shape. */
  radius?: number;
  /** Fills the gaps between the views' own blocks (the picture needs it). */
  background?: string;
  /** Where the wave starts, in window coordinates (a press's pageX/pageY). */
  origin?: { x: number; y: number } | null;
  /** Without `origin`: the centre of the bottom button, from the bottom. */
  sourceFromBottom?: number;
}) {
  const from = useRef<ComponentRef<typeof View>>(null);
  const to = useRef<ComponentRef<typeof View>>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [phase, setPhase] = useState<Phase>("idle");
  const [images, setImages] = useState<{ from: SkImage; to: SkImage } | null>(null);
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);
  const progress = useSharedValue(0);
  const reduce = useReducedMotion();

  // Follow `revealed` while rendering (React's "adjust state on a prop
  // change"), so the new view is laid out in the same pass.
  const [shown, setShown] = useState(revealed);
  if (revealed !== shown) {
    setShown(revealed);
    setPhase(revealed ? (reduce ? "done" : "capturing") : "idle");
    if (!revealed) {
      setImages(null);
      setStart(null);
    }
  }

  // Picture both views once the new one has been laid out behind the old.
  useEffect(() => {
    if (phase !== "capturing") return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      requestAnimationFrame(async () => {
        try {
          // Skia's typing predates React Native's element refs; it only
          // needs the native view behind the ref.
          const [a, b] = await Promise.all([makeImageFromView(from as never), makeImageFromView(to as never)]);
          if (cancelled) return;
          if (!a || !b) return setPhase("done");
          // The press point, from the window into this view.
          if (origin && from.current) {
            const at = await new Promise<{ x: number; y: number }>((resolve) =>
              from.current!.measureInWindow((x, y) => resolve({ x, y })),
            );
            if (cancelled) return;
            setStart({ x: origin.x - at.x, y: origin.y - at.y });
          }
          setImages({ from: a, to: b });
          setPhase("playing");
          progress.value = 0;
          progress.value = withTiming(1, { duration: DURATION, easing: Easing.bezier(0.45, 0, 0.25, 1) });
          timer = setTimeout(() => !cancelled && setPhase("done"), DURATION + 40);
        } catch {
          if (!cancelled) setPhase("done");
        }
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
    };
    // The origin is read once, when the wave starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, progress]);

  const { w, h } = size;
  const ox = start ? Math.min(Math.max(start.x, 0), w) : w / 2;
  const oy = start ? Math.min(Math.max(start.y, 0), h) : Math.max(h - sourceFromBottom, 0);
  const uniforms = useDerivedValue(() => ({
    uSize: [w, h],
    uOrigin: [ox, oy],
    uProgress: progress.value,
  }));

  const onLayout = (e: LayoutChangeEvent) => {
    if (phase !== "idle") return;
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
  };

  if (phase === "done")
    return (
      <View style={{ minHeight: h || undefined, borderRadius: radius, overflow: "hidden", backgroundColor: background }}>
        {done}
      </View>
    );

  const box = rect(0, 0, w, h);
  return (
    <View>
      {phase !== "idle" && (
        // The new view, behind the old one, at its size: pictured, not seen.
        <View
          ref={to}
          collapsable={false}
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: w,
            height: h,
            borderRadius: radius,
            overflow: "hidden",
            backgroundColor: background,
          }}
        >
          {done}
        </View>
      )}
      <View ref={from} collapsable={false} onLayout={onLayout} style={{ backgroundColor: background }}>
        {children}
      </View>
      {phase === "playing" && images && (
        <Canvas pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: w, height: h }}>
          <Group clip={rrect(box, radius, radius)}>
            <Fill>
              <Shader source={WAVE} uniforms={uniforms}>
                <ImageShader image={images.from} fit="fill" rect={box} />
                <ImageShader image={images.to} fit="fill" rect={box} />
              </Shader>
            </Fill>
          </Group>
        </Canvas>
      )}
    </View>
  );
}
