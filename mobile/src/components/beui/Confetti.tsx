import { useEffect, useState } from "react";
import { Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { FullWindowOverlay } from "react-native-screens";
import { scheduleOnRN } from "react-native-worklets";
import { useReducedMotionPreference } from "./primitives";

// beUI Native's Confetti (MIT, notice in ./LICENSE): paper physics solved in
// closed form, so any frame rate plays the same. Call confetti() from any
// handler; one <ConfettiHost /> at the root draws it, above everything. In
// the brand's blues and navy (the original throws orange and green, which
// the brand rules out). Nothing with reduced motion.

export type ConfettiOptions = {
  /** Where the burst starts, in window points. Defaults to the window's centre. */
  origin?: { x: number; y: number };
  count?: number;
  colors?: string[];
  /** 90 is straight up. */
  angle?: number;
  spread?: number;
  power?: number;
};

const BRAND = ["#0066cc", "#007ffa", "#3d8fe0", "#8dc3e8", "#0b1220", "#cfe6f8"];
const FRAME_MS = 1000 / 60;
const GRAVITY = 0.22;
const DRAG = 0.94;
const STAGGER_MS = 70;
const FADE_MS = 600;

type Piece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  spin: number;
  flip: number;
  flipSpeed: number;
  sway: number;
  swaySpeed: number;
  swayWidth: number;
  width: number;
  height: number;
  round: boolean;
  color: string;
  born: number;
  life: number;
};
type Burst = { id: number; pieces: Piece[]; duration: number };

const hosts = new Set<(options: ConfettiOptions) => void>();

/** Throws a burst from any handler. Needs one ConfettiHost mounted. */
export function confetti(options: ConfettiOptions = {}) {
  for (const host of hosts) host(options);
}

function makePieces(options: ConfettiOptions, fallback: { x: number; y: number }): Piece[] {
  const { origin = fallback, count = 80, colors = BRAND, angle = 90, spread = 70, power = 1 } = options;
  return Array.from({ length: count }, (_, i) => {
    const direction = ((angle + (Math.random() - 0.5) * spread) * Math.PI) / 180;
    const speed = (11 + Math.random() * 9) * power;
    const width = 5 + Math.random() * 5;
    return {
      x: origin.x + (Math.random() - 0.5) * 8,
      y: origin.y + (Math.random() - 0.5) * 8,
      vx: Math.cos(direction) * speed,
      vy: -Math.sin(direction) * speed,
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.24,
      flip: Math.random() * Math.PI,
      flipSpeed: 0.06 + Math.random() * 0.1,
      sway: Math.random() * Math.PI * 2,
      swaySpeed: 0.05 + Math.random() * 0.06,
      swayWidth: 0.4 + Math.random() * 0.7,
      width,
      height: width * (1.4 + Math.random() * 0.6),
      round: Math.random() < 0.25,
      color: colors[i % colors.length] ?? BRAND[0],
      born: Math.random() * STAGGER_MS,
      life: 2400 + Math.random() * 1000,
    };
  });
}

/** The layer confetti draws on: nothing until confetti() is called; never takes touches. */
export function ConfettiHost() {
  const [bursts, setBursts] = useState<Burst[]>([]);
  const off = useReducedMotionPreference();
  const { width, height } = useWindowDimensions();

  useEffect(() => {
    if (off) return;
    let next = 0;
    const host = (options: ConfettiOptions) => {
      const pieces = makePieces(options, { x: width / 2, y: height / 2 });
      const duration = Math.max(...pieces.map((p) => p.born + p.life));
      next += 1;
      const id = next;
      setBursts((list) => [...list, { id, pieces, duration }]);
    };
    hosts.add(host);
    return () => {
      hosts.delete(host);
    };
  }, [height, off, width]);

  const remove = (id: number) => setBursts((list) => list.filter((b) => b.id !== id));
  if (off || bursts.length === 0) return null;

  const layer = (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {bursts.map((b) => (
        <BurstLayer key={b.id} burst={b} onDone={remove} />
      ))}
    </View>
  );
  return Platform.OS === "ios" ? (
    <FullWindowOverlay unstable_accessibilityContainerViewIsModal={false}>{layer}</FullWindowOverlay>
  ) : (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.cover}>
      {layer}
    </View>
  );
}

function BurstLayer({ burst, onDone }: { burst: Burst; onDone: (id: number) => void }) {
  const clock = useSharedValue(0);
  useEffect(() => {
    clock.set(withTiming(
      burst.duration,
      { duration: burst.duration, easing: Easing.linear, reduceMotion: ReduceMotion.Never },
      (finished) => {
        if (finished) scheduleOnRN(onDone, burst.id);
      },
    ));
    // Once per burst.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return burst.pieces.map((piece, i) => <PieceView key={i} piece={piece} clock={clock} />);
}

function PieceView({ piece, clock }: { piece: Piece; clock: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const age = clock.value - piece.born;
    if (age < 0) return { opacity: 0 };
    const n = age / FRAME_MS;
    const decay = DRAG ** n;
    const travel = (DRAG * (1 - decay)) / (1 - DRAG);
    const sway = (piece.swayWidth / piece.swaySpeed) * (Math.cos(piece.sway) - Math.cos(piece.sway + piece.swaySpeed * n));
    const x = piece.x + piece.vx * travel + sway;
    const y = piece.y + piece.vy * travel + ((GRAVITY * DRAG) / (1 - DRAG)) * (n - travel);
    const fade = Math.min(1, (piece.life - age) / FADE_MS);
    return {
      opacity: Math.max(0, fade),
      transform: [
        { translateX: x - piece.width / 2 },
        { translateY: y - piece.height / 2 },
        { rotate: `${piece.rotation + piece.spin * n}rad` },
        { scaleY: Math.cos(piece.flip + piece.flipSpeed * n) },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.piece,
        {
          width: piece.width,
          height: piece.round ? piece.width : piece.height,
          borderRadius: piece.round ? piece.width / 2 : 1,
          backgroundColor: piece.color,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  cover: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 1000, elevation: 1000 },
  piece: { position: "absolute", left: 0, top: 0 },
});
