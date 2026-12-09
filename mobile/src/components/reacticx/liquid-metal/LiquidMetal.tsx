import { memo, useEffect, useMemo } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import {
  AlphaType,
  Canvas,
  ColorType,
  Fill,
  ImageShader,
  Shader,
  Skia,
  useImage,
  type DataSourceParam,
  type SkImage,
} from "@shopify/react-native-skia";
import { useDerivedValue, useFrameCallback, useSharedValue } from "react-native-reanimated";
import { LIQUID_METAL_SHADER } from "./shader";

// Reacticx "Liquid Metal" (MIT, (c) 2026 rit3zh, github.com/rit3zh/glow-ui;
// notice in ../LICENSE): an image's shape (its alpha) filled with flowing
// chrome stripes. Ported for the start-up screen: fixed size, the clock
// starts when `playing` turns on, and `onReady` says when the mark loaded
// (until then the screen shows the plain mark underneath).

const SHADER = Skia.RuntimeEffect.Make(LIQUID_METAL_SHADER);

const hexToRgb = (hex: string): [number, number, number] => {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return m ? [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255] : [0, 0, 0];
};

const emptyImage = (): SkImage =>
  Skia.Image.MakeImage(
    { width: 1, height: 1, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul },
    Skia.Data.fromBytes(new Uint8Array([0, 0, 0, 0])),
    4,
  )!;

type Props = {
  source: DataSourceParam;
  size: number;
  lightColor?: string;
  darkColor?: string;
  patternScale?: number;
  refraction?: number;
  edge?: number;
  patternBlur?: number;
  liquid?: number;
  speed?: number;
  edgeRadius?: number;
  rotation?: number;
  noiseStrength?: number;
  noiseScale?: number;
  bulgeStrength?: number;
  stripeWarp?: number;
  edgeSoftness?: number;
  /** Seconds into the flow it starts at (a nicer first frame than 0). */
  startAt?: number;
  playing?: boolean;
  onReady?: () => void;
  style?: StyleProp<ViewStyle>;
};

export const LiquidMetal = memo(function LiquidMetal({
  source,
  size,
  lightColor = "#ffffff",
  darkColor = "#231a10",
  patternScale = 0.94,
  refraction = 0.012,
  edge = 0.4,
  patternBlur = 0,
  liquid = 0.1,
  speed = 0.3,
  edgeRadius = 9,
  rotation = 0,
  noiseStrength = 1,
  noiseScale = 1,
  bulgeStrength = 1,
  stripeWarp = 1,
  edgeSoftness = 1,
  startAt = 0,
  playing = true,
  onReady,
  style,
}: Props) {
  const loaded = useImage(source);
  const fallback = useMemo(() => emptyImage(), []);
  const image = loaded ?? fallback;
  const time = useSharedValue(startAt);

  useEffect(() => {
    if (loaded) onReady?.();
  }, [loaded, onReady]);

  const frame = useFrameCallback((info) => {
    if (info.timeSincePreviousFrame != null) time.value += (info.timeSincePreviousFrame / 1000) * speed;
  }, false);
  useEffect(() => {
    frame.setActive(playing && loaded != null);
  }, [frame, playing, loaded]);

  // The image fills the square, centred (it is square already).
  const rect = useMemo(() => {
    if (!loaded) return Skia.XYWHRect(0, 0, size, size);
    const k = Math.min(size / loaded.width(), size / loaded.height());
    const w = loaded.width() * k;
    const h = loaded.height() * k;
    return Skia.XYWHRect((size - w) / 2, (size - h) / 2, w, h);
  }, [loaded, size]);

  const light = useMemo(() => hexToRgb(lightColor), [lightColor]);
  const dark = useMemo(() => hexToRgb(darkColor), [darkColor]);
  const hasMask = loaded ? 1 : 0;
  const radians = (rotation * Math.PI) / 180;

  const uniforms = useDerivedValue(() => ({
    u_scene: [size, size, time.value, 1],
    u_params: [patternScale, refraction, edge, patternBlur],
    u_extra: [liquid, edgeRadius, hasMask, radians],
    u_rect: [rect.x, rect.y, rect.width, rect.height],
    u_tuning: [noiseScale, bulgeStrength, edgeSoftness, stripeWarp],
    u_noiseStrength: noiseStrength,
    u_lightColor: light,
    u_darkColor: dark,
  }));

  if (!SHADER || !loaded) return <View style={[{ width: size, height: size }, style]} />;

  return (
    <Canvas style={[{ width: size, height: size }, style]}>
      <Fill>
        <Shader source={SHADER} uniforms={uniforms}>
          <ImageShader image={image} rect={rect} fit="contain" tx="decal" ty="decal" />
        </Shader>
      </Fill>
    </Canvas>
  );
});
