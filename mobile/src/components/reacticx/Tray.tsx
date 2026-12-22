// Tray: a floating sheet from below that resizes to its content and can
// move between views inside it (pick → confirm → done) without closing.
//
// Adapted from Reacticx's "Tray" (https://reacticx.com/components/tray),
// MIT License, Copyright (c) 2026 rit3zh; see ./LICENSE. Changes: the pan
// gesture uses Gesture Handler 3's hooks; colours, type and the scrim come
// from the app's theme; the modal content sits in its own
// GestureHandlerRootView (Android needs one inside a Modal); haptic on
// dismiss; no detents; the API is controlled by `open` / `onOpenChange`. It
// never grows over the status bar or, with the keyboard up, past the top of
// the screen: what doesn't fit scrolls inside (December 22, 2026).
//
// Motion (unchanged from Reacticx): it rises on a spring from 0.9 scale and
// below the screen; a new view slides in from the side it was pushed from;
// height changes spring to the new content; a drag follows the finger 1:1,
// rubber-bands above its top, and closes on distance or on a flick (the
// release velocity projected forward, as iOS does); the backdrop fades as
// it is dragged. With reduced motion everything fades instead.

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { GestureDetector, GestureHandlerRootView, usePanGesture } from "react-native-gesture-handler";
import { KeyboardAvoidingView, useKeyboardState } from "react-native-keyboard-controller";
import { KEYBOARD_ROOM, KeyboardBar } from "@/components/keyboard";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
  type WithSpringConfig,
  type WithTimingConfig,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { ChevronLeft, X } from "lucide-react-native";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// ---------- Motion (Reacticx's values) ----------

const PRESENT_SPRING: WithSpringConfig = { damping: 30, stiffness: 280, mass: 0.9 };
const HEIGHT_SPRING: WithSpringConfig = { damping: 26, stiffness: 260, mass: 0.75, overshootClamping: true };
const DRAG_RETURN_SPRING: WithSpringConfig = { damping: 26, stiffness: 300, mass: 0.9 };
const VIEW_IN_SPRING: WithSpringConfig = { damping: 26, stiffness: 280, mass: 0.7 };
const VIEW_OUT_TIMING: WithTimingConfig = { duration: 160, easing: Easing.out(Easing.quad) };
const START_SCALE = 0.9;
const TRAVEL_PADDING = 56;
const VIEW_SLIDE = 26;
const VIEW_START_SCALE = 0.9;
const OVER_DRAG = 0.55;
const BACKDROP_FALLOFF = 0.45;
const FLICK_PROJECTION = 0.35;
const CLOSE_THRESHOLD = 96;
const CLOSE_VELOCITY = 900;
const RADIUS = 38;
/** Air over the tray, and between it and the keyboard's bar. */
const AIR = 8;
/** How far it stretches when pulled up. */
const OVER_PULL = 40;
const FADE: WithTimingConfig = { duration: 200, easing: Easing.bezier(0.23, 1, 0.32, 1) };

function rubberBand(distance: number, dimension: number) {
  "worklet";
  return (1 - 1 / ((distance * OVER_DRAG) / Math.max(dimension, 1) + 1)) * Math.max(dimension, 1);
}

// ---------- Context ----------

type TrayContextValue = {
  open: boolean;
  close: () => void;
  view: string;
  direction: number;
  canGoBack: boolean;
  setView: (view: string) => void;
  goBack: () => void;
};

const TrayContext = createContext<TrayContextValue | null>(null);

/** Inside a tray: close it or move between its views. */
export function useTray() {
  const ctx = use(TrayContext);
  if (!ctx) throw new Error("useTray must be used inside <Tray>");
  return ctx;
}

function usePalette() {
  const { c, mode } = useTheme();
  return {
    surface: c.raised,
    border: c.line,
    handle: c.surface2,
    text: c.text,
    muted: c.muted,
    backdrop: mode === "dark" ? "rgba(0, 0, 0, 0.55)" : "rgba(11, 18, 32, 0.4)",
  };
}

// ---------- Root ----------

/**
 * A tray. Controlled: `open` and `onOpenChange`. Put its views in
 * `<Tray.View id>`; the first view shown is `defaultView`, and it starts
 * there again each time it opens.
 */
function TrayRoot({
  open,
  onOpenChange,
  defaultView = "default",
  label,
  dismissible = true,
  handle = true,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultView?: string;
  /** Read by screen readers when it opens. */
  label: string;
  /** False while something is in flight (a payment): no drag or tap-out. */
  dismissible?: boolean;
  /** False when the content draws <Tray.Handle /> itself (so an effect
   * over the content, like the canje wave, covers the handle too). */
  handle?: boolean;
  children: ReactNode;
}) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();

  const [stack, setStack] = useState<{ views: string[]; direction: number }>({
    views: [defaultView],
    direction: 1,
  });
  const view = stack.views[stack.views.length - 1];
  const setView = useCallback(
    (next: string) =>
      setStack((s) => (s.views[s.views.length - 1] === next ? s : { views: [...s.views, next], direction: 1 })),
    [],
  );
  const goBack = useCallback(
    () => setStack((s) => (s.views.length < 2 ? s : { views: s.views.slice(0, -1), direction: -1 })),
    [],
  );

  // Mounted while open and while it leaves.
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) {
    setMounted(true);
    setStack({ views: [defaultView], direction: 1 });
  }

  // The room there is: under the status bar, over the home bar or the
  // keyboard with its own bar.
  const screen = useWindowDimensions().height;
  const keyboard = useKeyboardState((s) => (s.isVisible ? s.height : 0));
  const foot = Math.max(insets.bottom, 12);
  const room = screen - insets.top - AIR - (keyboard > 0 ? keyboard + KEYBOARD_ROOM + AIR : foot);
  const [content, setContent] = useState(0);
  const scrolls = content > room + 1;
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);

  const present = useSharedValue(0);
  const offset = useSharedValue(0);
  const start = useSharedValue(0);
  const height = useSharedValue(0);
  const travel = useSharedValue(0);
  const measured = useRef(0);
  const presented = useRef(false);

  const close = useCallback(() => {
    if (dismissible) onOpenChange(false);
  }, [dismissible, onOpenChange]);

  const finish = useCallback(() => {
    presented.current = false;
    measured.current = 0;
    setContent(0);
    height.set(0);
    travel.set(0);
    offset.set(0);
    present.set(0);
    setMounted(false);
  }, [height, travel, offset, present]);

  const leave = useCallback(
    (velocity = 0) => {
      if (reduce) {
        present.set(
          withTiming(0, FADE, (done) => {
            if (done) scheduleOnRN(finish);
          }),
        );
        return;
      }
      present.set(
        withSpring(
          0,
          { ...PRESENT_SPRING, velocity: -velocity / Math.max(travel.get(), 1), overshootClamping: true },
          (done) => {
            if (done) scheduleOnRN(finish);
          },
        ),
      );
    },
    [reduce, present, travel, finish],
  );

  useEffect(() => {
    if (!open && presented.current) leave();
    // Closing from the parent (a button inside, a finished payment).
  }, [open, leave]);

  const onContentLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const next = Math.round(e.nativeEvent.layout.height);
      if (next <= 0 || Math.abs(measured.current - next) < 1) return;
      const first = measured.current === 0;
      const shown = Math.min(next, room);
      measured.current = next;
      setContent(next);
      travel.set(shown + insets.bottom + TRAVEL_PADDING);
      height.set(first || reduce ? shown : withSpring(shown, HEIGHT_SPRING));
      if (presented.current) return;
      presented.current = true;
      offset.set(0);
      present.set(reduce ? withTiming(1, FADE) : withSpring(1, PRESENT_SPRING));
    },
    [insets.bottom, room, reduce, travel, height, offset, present],
  );

  // The keyboard came or went: fit the new room, and show the end of the
  // content, where the field and its button are.
  useEffect(() => {
    if (!measured.current) return;
    const shown = Math.min(measured.current, room);
    height.set(reduce ? shown : withSpring(shown, HEIGHT_SPRING));
    if (keyboard > 0 && measured.current > room + 1) {
      const t = setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 60);
      return () => clearTimeout(t);
    }
  }, [room, keyboard, reduce, height]);

  const dragClose = useCallback(
    (velocity: number) => {
      onOpenChange(false);
      leave(velocity);
    },
    [onOpenChange, leave],
  );

  const pan = usePanGesture({
    // While the content scrolls, a drag is the scroll.
    enabled: dismissible && !reduce && !scrolls,
    activeOffsetY: [-8, 8],
    failOffsetX: [-14, 14],
    onBegin: () => {
      start.set(offset.get());
    },
    onUpdate: (e) => {
      const next = start.get() + e.translationY;
      offset.set(next < 0 ? -rubberBand(-next, OVER_PULL) : next);
    },
    onDeactivate: (e) => {
      const projected = offset.get() + e.velocityY * FLICK_PROJECTION;
      if (projected > CLOSE_THRESHOLD || (e.velocityY > CLOSE_VELOCITY && offset.get() > 0)) {
        scheduleOnRN(dragClose, e.velocityY);
        return;
      }
      offset.set(withSpring(0, { ...DRAG_RETURN_SPRING, velocity: e.velocityY }));
    },
  });

  const sheet = useAnimatedStyle(() =>
    reduce
      ? { opacity: present.get() }
      : {
          transform: [
            { translateY: (1 - present.get()) * travel.get() + offset.get() },
            { scale: interpolate(present.get(), [0, 1], [START_SCALE, 1], Extrapolation.CLAMP) },
          ],
        },
  );
  const sized = useAnimatedStyle(() => ({ height: height.get(), opacity: height.get() === 0 ? 0 : 1 }));
  const backdrop = useAnimatedStyle(() => ({
    opacity:
      Math.min(present.get(), 1) *
      interpolate(offset.get(), [0, Math.max(travel.get(), 1)], [1, BACKDROP_FALLOFF], Extrapolation.CLAMP),
  }));

  const ctx = useMemo<TrayContextValue>(
    () => ({
      open,
      close,
      view,
      direction: stack.direction,
      canGoBack: stack.views.length > 1,
      setView,
      goBack,
    }),
    [open, close, view, stack.direction, stack.views.length, setView, goBack],
  );

  if (!mounted) return null;
  return (
    <TrayContext value={ctx}>
      <Modal transparent statusBarTranslucent navigationBarTranslucent visible animationType="none" onRequestClose={close}>
        <GestureHandlerRootView style={styles.fill}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: palette.backdrop }, backdrop]}>
            <Pressable
              accessibilityLabel="Cerrar"
              accessibilityRole="button"
              onPress={close}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          {/* A field inside (the Yappy number) lifts the tray over the keyboard,
              on Android too (React Native's own version did nothing there and
              the keyboard covered the field). */}
          {/* The wrap keeps its foot under the tray, so the lift takes it off:
              the tray ends just over the keyboard's bar. */}
          <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={KEYBOARD_ROOM + AIR - foot} pointerEvents="box-none">
          <View style={[styles.wrap, { paddingBottom: foot }]} pointerEvents="box-none">
            <GestureDetector gesture={pan}>
              <Animated.View
                accessibilityViewIsModal
                accessibilityLabel={label}
                style={[
                  styles.sheet,
                  { backgroundColor: palette.surface, borderColor: palette.border, borderRadius: RADIUS },
                  sheet,
                ]}
              >
                <Animated.View style={[styles.clip, { borderRadius: RADIUS }, sized]}>
                  <ScrollView
                    ref={scroller}
                    style={StyleSheet.absoluteFill}
                    scrollEnabled={scrolls}
                    bounces={scrolls}
                    showsVerticalScrollIndicator={scrolls}
                    keyboardShouldPersistTaps="handled"
                    contentInsetAdjustmentBehavior="never"
                  >
                    <View onLayout={onContentLayout}>
                      {handle ? <TrayHandle /> : null}
                      {children}
                    </View>
                  </ScrollView>
                </Animated.View>
              </Animated.View>
            </GestureDetector>
          </View>
          </KeyboardAvoidingView>
          {/* The app's keyboard bar sits under this modal, so the tray has its own. */}
          <KeyboardBar />
        </GestureHandlerRootView>
      </Modal>
    </TrayContext>
  );
}

// ---------- Views ----------

/** One screen inside the tray. Pushing a view slides it in from the side. */
function TrayView({ id, children, style }: { id: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { view, direction } = useTray();
  const reduce = useReducedMotion();
  const active = view === id;
  const [rendered, setRendered] = useState(active);
  if (active && !rendered) setRendered(true);
  const progress = useSharedValue(active ? 1 : 0);
  const from = useSharedValue(0);

  useEffect(() => {
    if (active) {
      from.set(direction);
      progress.set(reduce ? withTiming(1, FADE) : withSpring(1, VIEW_IN_SPRING));
      return;
    }
    if (progress.get() === 0) return;
    from.set(-direction);
    progress.set(
      withTiming(0, reduce ? FADE : VIEW_OUT_TIMING, (done) => {
        if (done) scheduleOnRN(setRendered, false);
      }),
    );
  }, [active, direction, reduce, progress, from]);

  const layer = useAnimatedStyle(() =>
    reduce
      ? { opacity: progress.get() }
      : {
          opacity: progress.get(),
          transform: [
            { translateX: (1 - progress.get()) * VIEW_SLIDE * from.get() },
            { scale: interpolate(progress.get(), [0, 1], [VIEW_START_SCALE, 1], Extrapolation.CLAMP) },
          ],
        },
  );

  if (!rendered) return null;
  return (
    <Animated.View
      pointerEvents={active ? "auto" : "none"}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? "auto" : "no-hide-descendants"}
      style={[active ? styles.activeLayer : styles.idleLayer, layer, style]}
    >
      {children}
    </Animated.View>
  );
}

// ---------- Parts ----------

function TrayHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const palette = usePalette();
  const { canGoBack, goBack, close } = useTray();
  return (
    <View style={styles.header}>
      {canGoBack ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Atrás" hitSlop={12} onPress={goBack} style={styles.icon}>
          <ChevronLeft size={22} color={palette.muted} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>
          {title}
        </Text>
        {subtitle ? <Text style={[styles.subtitle, { color: palette.muted }]}>{subtitle}</Text> : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" hitSlop={12} onPress={close} style={styles.icon}>
        <X size={20} color={palette.muted} />
      </Pressable>
    </View>
  );
}

function TrayBody({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.body, style]}>{children}</View>;
}

function TrayText({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const palette = usePalette();
  return <Text style={[styles.text, { color: palette.muted }, style]}>{children}</Text>;
}

/** The shared progress a parent can read (unused today; kept for parity). */
/** The grab bar at the top; drawn by the tray unless `handle={false}`. */
function TrayHandle() {
  const palette = usePalette();
  return (
    <View style={styles.handleArea}>
      <View style={[styles.handle, { backgroundColor: palette.handle }]} />
    </View>
  );
}

export type TrayProgress = SharedValue<number>;

export const Tray = Object.assign(TrayRoot, {
  View: TrayView,
  Handle: TrayHandle,
  Header: TrayHeader,
  Body: TrayBody,
  Text: TrayText,
});

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: "flex-end" },
  wrap: { paddingHorizontal: 10 },
  sheet: {
    borderWidth: StyleSheet.hairlineWidth,
    ...Platform.select({
      ios: { shadowColor: "#0b1220", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.18, shadowRadius: 12 },
      android: { elevation: 12 },
      default: { boxShadow: "0 6px 24px rgba(11, 18, 32, 0.18)" },
    }),
  },
  clip: { overflow: "hidden" },
  handleArea: { alignItems: "center", paddingTop: 10, paddingBottom: 2 },
  handle: { width: 38, height: 5, borderRadius: 3 },
  activeLayer: { width: "100%" },
  idleLayer: { position: "absolute", left: 0, right: 0, bottom: 0 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 22, paddingTop: 10, paddingBottom: 12 },
  icon: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: font.semibold, fontSize: 19, letterSpacing: -0.2 },
  subtitle: { fontFamily: font.regular, fontSize: 14, marginTop: 2 },
  body: { paddingHorizontal: 22, paddingBottom: 18, gap: 14 },
  text: { fontFamily: font.regular, fontSize: 15, lineHeight: 22 },
});
