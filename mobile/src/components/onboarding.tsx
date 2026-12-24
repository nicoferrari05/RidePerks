import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
  type StyleProp,
  type ViewStyle,
  type TextInputInstance,
  type TextInputProps,
} from "react-native";
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  Keyframe,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ClockStyle } from "@/components/platform/ClockStyle";
import { useIsFocused } from "expo-router";
import { ChevronLeft, X, type LucideIcon } from "lucide-react-native";
import { MeshGradient } from "./reacticx/MeshGradient";
import { BrandLockup } from "./auth";
import { PressScale } from "./PressScale";
import { KEYBOARD_ROOM } from "./keyboard";
import { auth, BUTTON_DEPTH, font } from "@/theme/tokens";

// The driver's onboarding (December 17, 2026; the user's reference: a wallet
// app whose blue rises from the bottom to the top between steps). The same
// moving mesh as the sign-in screens, in the same blues all the way (the
// reference changes colour per step; the user wants one). On the first
// screen it is the sign-in dome at the bottom; on every later step it hangs
// from the top like a drop of jelly, and each step reshapes it with a
// spring that overshoots and wobbles. The logo glides from the top left to
// the middle of the blue and turns white, so its blue symbol never sits on
// the blue. Sign-up is the last step, after the driver has seen what they
// get (lazy registration).
//
// Polished December 17, 2026, after the user's first try on the iPhone: the
// back button sits above everything (the content layer covered it), the
// step list moves with transforms and measured heights only (animating font
// sizes stuttered), the account steps are one question and one field so
// they fit above the keyboard, and if a step ever doesn't fit (a small
// phone) the content scrolls instead of running under the logo.

export const INK = auth.text;
export const MUTED = auth.muted;
export const BLUE = "#0066cc";
const FAINT = "#9aa1ad";
const FIELD = "#f3f5f9";

/** How far above the first screen's content the dome starts. */
const RISE = 88;
/** Below the safe area: the logo and back button, then the progress bar. */
export const CHROME = 66;
/** The account steps' blue ends here (below the safe area). */
export const ACCOUNT_BAND = 76;

const JELLY = { stiffness: 90, damping: 9, mass: 1 };
const SNAP = { stiffness: 150, damping: 17, mass: 1 };
const RESHAPE = { stiffness: 150, damping: 11, mass: 1 };
/** Apple-like ease-out for everything that isn't the jelly. */
const EASE = Easing.bezier(0.22, 1, 0.36, 1);

/**
 * The gradient's motion. `up` runs 0 (dome at the bottom) to 1 (hanging from
 * the top); `bottom` is the hanging edge in points from the top.
 */
export function useJelly(startUp: boolean, startBottom: number) {
  const { height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const up = useSharedValue(startUp ? 1 : 0);
  const domeEdge = useSharedValue(height * 0.56);
  const edge = useSharedValue(startUp ? -60 : height * 0.56);
  const bottom = useSharedValue(startUp ? startBottom : -1);
  const curve = useSharedValue(startUp ? 30 : 0);

  const wobble = useCallback(
    (big: boolean) => {
      curve.set(
        reduce
          ? 30
          : withSequence(
              withTiming(big ? 96 : 62, { duration: big ? 220 : 160, easing: Easing.out(Easing.quad) }),
              withSpring(30, { stiffness: 120, damping: 7 }),
            ),
      );
    },
    [curve, reduce],
  );

  /** From the dome at the bottom up to the top, ending at `target`. */
  const raise = useCallback(
    (target: number) => {
      if (reduce) {
        up.set(withTiming(1, { duration: 220 }));
        edge.set(-60);
        bottom.set(target);
        curve.set(30);
        return;
      }
      bottom.set(height + 140);
      up.set(withSpring(1, SNAP));
      edge.set(withSpring(-60, { stiffness: 110, damping: 15 }));
      bottom.set(withDelay(70, withSpring(target, JELLY)));
      wobble(true);
    },
    [bottom, curve, edge, height, reduce, up, wobble],
  );

  /** Back down to the first screen's dome. */
  const lower = useCallback(() => {
    if (reduce) {
      up.set(withTiming(0, { duration: 220 }));
      edge.set(domeEdge.get());
      bottom.set(-1);
      return;
    }
    up.set(withSpring(0, SNAP));
    edge.set(withDelay(60, withSpring(domeEdge.get(), JELLY)));
    bottom.set(
      withSpring(height + 140, { stiffness: 120, damping: 18 }, (done) => {
        if (done) bottom.set(-1);
      }),
    );
    curve.set(withTiming(0, { duration: 200 }));
  }, [bottom, curve, domeEdge, edge, height, reduce, up]);

  /** A new step: the hanging edge springs to `target` and wobbles. */
  const reshape = useCallback(
    (target: number) => {
      if (reduce) {
        bottom.set(withTiming(target, { duration: 200 }));
        return;
      }
      bottom.set(withSpring(target, RESHAPE));
      wobble(false);
    },
    [bottom, reduce, wobble],
  );

  /** The first screen measured its content: the dome sits just above it. */
  const setDome = useCallback(
    (y: number) => {
      domeEdge.set(y);
      if (up.get() === 0) edge.set(withTiming(y, { duration: 160 }));
    },
    [domeEdge, edge, up],
  );

  return { up, edge, bottom, curve, raise, lower, reshape, setDome };
}

export type Jelly = ReturnType<typeof useJelly>;

/**
 * The whole screen: the mesh, the content at the bottom (lifted with the
 * keyboard, scrolling only if it can't fit), then the logo, back button and
 * progress on top of it all, so they always take a tap.
 */
export function OnboardingScene({
  jelly,
  onBack,
  steps,
  children,
  overlay,
  onClose,
  light = false,
  card = false,
}: {
  jelly: Jelly;
  onBack?: () => void;
  steps?: { count: number; index: number };
  children: ReactNode;
  /** Drawn on the blue (the estimate's big number, the paywall's pitch). */
  overlay?: ReactNode;
  /** A close button at the top right (the paywall). */
  onClose?: () => void;
  /** White status bar: the blue hangs from the top (the welcome screens). */
  light?: boolean;
  /** The driver's card is on the blue. It carries the logo, so the one at the
   * top steps aside (never two on a screen) and the bar goes up beside the
   * back button. */
  card?: boolean;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const keyboard = useReanimatedKeyboardAnimation();
  const lockupW = (999 / 180) * 26;
  const scroll = useRef<ScrollViewInstance>(null);
  const [box, setBox] = useState(0);
  const [inner, setInner] = useState(0);
  const overflows = inner > box + 1;

  const aside = useSharedValue(card ? 1 : 0);
  useEffect(() => {
    aside.set(withTiming(card ? 1 : 0, { duration: card ? 160 : 320, easing: EASE }));
  }, [aside, card]);

  const lift = useAnimatedStyle(() => ({
    paddingBottom: Math.max(
      insets.bottom + 14,
      -keyboard.height.get() + 12 + KEYBOARD_ROOM * keyboard.progress.get(),
    ),
  }));
  const logo = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(jelly.up.get(), [0, 1], [20, (width - lockupW) / 2]) },
      { translateY: insets.top + 8 + 11 },
    ],
  }));
  const colorLogo = useAnimatedStyle(() => ({ opacity: interpolate(jelly.up.get(), [0, 0.45], [1, 0], "clamp") }));
  const whiteLogo = useAnimatedStyle(() => ({
    opacity: interpolate(jelly.up.get(), [0.35, 0.8], [0, 1], "clamp") * (1 - aside.get()),
  }));
  const chrome = useAnimatedStyle(() => ({ opacity: interpolate(jelly.up.get(), [0.4, 1], [0, 1], "clamp") }));
  const bar = useAnimatedStyle(() => ({
    opacity: interpolate(jelly.up.get(), [0.4, 1], [0, 1], "clamp"),
    transform: [{ translateY: aside.get() * BAR_UP }],
  }));

  return (
    <View style={styles.screen}>
      <ClockStyle style={steps || light ? "light" : "dark"} animated />
      <MeshGradient
        width={width}
        height={height}
        edge={jelly.edge}
        curve={40}
        bottom={jelly.bottom}
        bottomCurve={jelly.curve}
        animated={focused}
        style={StyleSheet.absoluteFill}
      />
      {overlay}
      <Animated.View
        testID="onboarding-content"
        style={[styles.content, { top: steps ? insets.top + CHROME + 8 : insets.top + 60 }, lift]}
      >
        <ScrollView
          ref={scroll}
          scrollEnabled={overflows}
          bounces={false}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onLayout={(e) => setBox(e.nativeEvent.layout.height)}
          onContentSizeChange={(_, h) => {
            setInner(h);
            // Too tall for the room left (a small phone with the keyboard
            // up): keep the field and the button in sight.
            if (h > box + 1) scroll.current?.scrollToEnd({ animated: false });
          }}
          contentContainerStyle={styles.scrollInner}
        >
          {children}
        </ScrollView>
      </Animated.View>
      <Animated.View style={[styles.logo, logo]} pointerEvents="none">
        <Animated.View style={colorLogo}>
          <BrandLockup height={26} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, whiteLogo]}>
          <BrandLockup height={26} color="#ffffff" mono />
        </Animated.View>
      </Animated.View>
      {steps ? (
        <Animated.View style={[styles.steps, { top: insets.top + 58 }, bar]} pointerEvents="none">
          <Progress count={steps.count} index={steps.index} />
        </Animated.View>
      ) : null}
      {onBack ? (
        <Animated.View style={[styles.back, { top: insets.top + 8 }, chrome]}>
          <PressScale
            accessibilityRole="button"
            accessibilityLabel="Volver"
            onPress={onBack}
            hitSlop={8}
            scaleTo={0.9}
            style={styles.backButton}
          >
            <ChevronLeft size={22} color="#ffffff" strokeWidth={2.2} />
          </PressScale>
        </Animated.View>
      ) : null}
      {onClose ? (
        <Animated.View style={[styles.close, { top: insets.top + 8 }, chrome]}>
          <PressScale
            accessibilityRole="button"
            accessibilityLabel="Cerrar"
            onPress={onClose}
            hitSlop={8}
            scaleTo={0.9}
            style={styles.backButton}
          >
            <X size={20} color="#ffffff" strokeWidth={2.2} />
          </PressScale>
        </Animated.View>
      ) : null}
    </View>
  );
}

/** A thin white bar that fills as the steps go by (a transform, no layout). */
function Progress({ count, index }: { count: number; index: number }) {
  const reduce = useReducedMotion();
  const to = (index + 1) / count;
  const fill = useSharedValue(to);
  useEffect(() => {
    fill.set(reduce ? to : withTiming(to, { duration: 420, easing: EASE }));
  }, [fill, reduce, to]);
  const bar = useAnimatedStyle(() => ({
    transform: [{ translateX: -PROGRESS_W * (1 - Math.min(1, Math.max(0, fill.get()))) }],
  }));
  return (
    <View
      style={styles.track}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={"Paso " + (index + 1) + " de " + count}
    >
      <Animated.View style={[styles.trackFill, bar]} />
    </View>
  );
}
const PROGRESS_W = 132;
/** From under the logo to the middle of the back button. */
const BAR_UP = -30.5;

/**
 * Each step's content. On the phone it fades in and rises a little after the
 * last one has faded out (no two steps on screen at once). Expo web leaves
 * entering views absolutely positioned, so the preview shows it plainly.
 */
export function Stage({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const entering = useMemo(
    () =>
      new Keyframe({
        0: { opacity: 0, transform: [{ translateY: 14 }] },
        100: { opacity: 1, transform: [{ translateY: 0 }], easing: EASE },
      })
        .duration(360)
        .delay(110),
    [],
  );
  const exiting = useMemo(
    () => new Keyframe({ 0: { opacity: 1 }, 100: { opacity: 0, easing: Easing.out(Easing.quad) } }).duration(110),
    [],
  );
  if (Platform.OS === "web" || reduce) return <View style={style}>{children}</View>;
  return (
    <Animated.View entering={entering} exiting={exiting} style={style}>
      {children}
    </Animated.View>
  );
}

/** A step's question, ink on white. One line, no subtitle. */
export function StepTitle({ title, small = false }: { title: string; small?: boolean }) {
  return (
    <Text accessibilityRole="header" style={[styles.title, small && styles.titleSmall]}>
      {title}
    </Text>
  );
}

/** The main action on white: a navy pill, like the reference's black one. */
export function InkButton({
  label,
  onPress,
  pending = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  pending?: boolean;
  disabled?: boolean;
}) {
  const off = pending || disabled;
  return (
    <PressScale
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: pending }}
      style={[
        styles.ink,
        {
          opacity: disabled && !pending ? 0.3 : pending ? 0.75 : 1,
          transitionProperty: "opacity",
          transitionDuration: 180,
        },
      ]}
    >
      <Text style={styles.inkText}>{pending ? "Un momento…" : label}</Text>
    </PressScale>
  );
}

/** A quiet text action. */
export function QuietButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      hitSlop={8}
      style={({ pressed }) => [styles.quiet, { opacity: pressed ? 0.45 : 1 }]}
    >
      <Text style={styles.quietText}>{label}</Text>
    </Pressable>
  );
}

/** One choice in a list (the platform), the whole row a button. */
export function ChoiceRow({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <PressScale
      onPress={onPress}
      scaleTo={0.98}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={[
        styles.choice,
        {
          backgroundColor: selected ? "#e8f1fc" : FIELD,
          borderColor: selected ? BLUE : "transparent",
          transitionProperty: ["backgroundColor", "borderColor"],
          transitionDuration: 180,
        },
      ]}
    >
      <Text style={[styles.choiceText, selected && { color: BLUE }]}>{label}</Text>
      <Radio on={selected} />
    </PressScale>
  );
}

function Radio({ on }: { on: boolean }) {
  const reduce = useReducedMotion();
  const s = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    s.set(reduce ? (on ? 1 : 0) : on ? withSpring(1, { stiffness: 420, damping: 20 }) : withTiming(0, { duration: 120 }));
  }, [on, reduce, s]);
  const dot = useAnimatedStyle(() => ({ opacity: Math.min(1, s.get() * 2), transform: [{ scale: s.get() }] }));
  return (
    <View style={[styles.radio, on && { borderColor: BLUE }]}>
      <Animated.View style={[styles.radioDot, dot]} />
    </View>
  );
}

/** A field on white; the step's title is its question, so no visible label. */
export function OnboardField({
  label,
  ref,
  password = false,
  ...input
}: TextInputProps & { label: string; ref?: Ref<TextInputInstance>; password?: boolean }) {
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  return (
    <View
      style={[
        styles.field,
        focused && styles.fieldFocused,
        { transitionProperty: ["borderColor", "backgroundColor"], transitionDuration: 160 },
      ]}
    >
      <TextInput
        {...input}
        ref={ref}
        secureTextEntry={password && !visible}
        accessibilityLabel={label}
        placeholderTextColor={FAINT}
        selectionColor={BLUE}
        cursorColor={BLUE}
        onFocus={(e) => {
          setFocused(true);
          input.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          input.onBlur?.(e);
        }}
        style={[styles.input, password && { paddingRight: 72 }]}
      />
      {password ? (
        <Pressable
          onPress={() => setVisible((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          hitSlop={8}
          style={({ pressed }) => [styles.eye, { opacity: pressed ? 0.45 : 1 }]}
        >
          <Text style={styles.eyeText}>{visible ? "Ocultar" : "Ver"}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export type StepRow = { icon: LucideIcon; title: string; text: string };

/**
 * The reference's list of steps: the current one large with its line under
 * it, the others small (done ones in ink, the rest faint). Moving on is all
 * transforms, colours and a measured height: no layout jumps.
 */
export function StepList({ rows, index }: { rows: StepRow[]; index: number }) {
  return (
    <View>
      {rows.map((row, i) => (
        <StepListRow key={row.title} row={row} current={i === index} done={i < index} />
      ))}
    </View>
  );
}

const BIG = 28;
const SMALL = 17;

function StepListRow({ row, current, done }: { row: StepRow; current: boolean; done: boolean }) {
  const reduce = useReducedMotion();
  const grow = useSharedValue(current ? 1 : 0);
  const [textH, setTextH] = useState(0);
  useEffect(() => {
    const to = current ? 1 : 0;
    grow.set(reduce ? to : withTiming(to, { duration: 420, easing: EASE }));
  }, [current, grow, reduce]);
  const base = done ? INK : FAINT;
  const Icon = row.icon;

  const titleBox = useAnimatedStyle(() => ({ height: interpolate(grow.get(), [0, 1], [24, 36]) }));
  const title = useAnimatedStyle(() => ({
    color: interpolateColor(grow.get(), [0, 1], [base, INK]),
    transform: [{ scale: interpolate(grow.get(), [0, 1], [SMALL / BIG, 1]) }],
  }));
  const blueIcon = useAnimatedStyle(() => ({ opacity: done ? 1 : grow.get() }));
  const text = useAnimatedStyle(() => ({
    height: textH * grow.get(),
    opacity: interpolate(grow.get(), [0.5, 1], [0, 1], "clamp"),
  }));

  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole={current ? "header" : undefined}
      accessibilityLabel={row.title + (current ? ". " + row.text : done ? ", listo" : "")}
    >
      <View style={styles.rowHead}>
        <View style={styles.rowIcon}>
          <Icon size={20} color={FAINT} strokeWidth={1.9} />
          <Animated.View style={[StyleSheet.absoluteFill, blueIcon]}>
            <Icon size={20} color={BLUE} strokeWidth={1.9} />
          </Animated.View>
        </View>
        <Animated.View style={[styles.rowTitleBox, titleBox]}>
          <Animated.Text numberOfLines={1} style={[styles.rowTitle, title]}>
            {row.title}
          </Animated.Text>
        </Animated.View>
      </View>
      <Animated.View style={[styles.rowTextBox, text]}>
        <View
          style={styles.rowTextMeasure}
          onLayout={(e) => {
            const h = Math.ceil(e.nativeEvent.layout.height);
            if (h !== textH) setTextH(h);
          }}
        >
          <Text style={styles.rowText}>{row.text}</Text>
        </View>
      </Animated.View>
    </View>
  );
}

/** Where the dome must start on the first screen, from its content's height. */
export function domeEdgeFor(screenHeight: number, bottomInset: number, contentHeight: number) {
  return Math.max(screenHeight * 0.32, screenHeight - bottomInset - 14 - contentHeight - RISE);
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#ffffff" },
  logo: { position: "absolute", left: 0, top: 0 },
  back: { position: "absolute", left: 16 },
  close: { position: "absolute", right: 16 },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
  },
  steps: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  track: { width: PROGRESS_W, height: 5, borderRadius: 999, overflow: "hidden", backgroundColor: "rgba(255, 255, 255, 0.32)" },
  trackFill: { width: PROGRESS_W, height: "100%", borderRadius: 999, backgroundColor: "#ffffff" },
  content: { position: "absolute", left: 0, right: 0, bottom: 0 },
  scrollInner: {
    flexGrow: 1,
    justifyContent: "flex-end",
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    paddingHorizontal: 24,
  },
  title: { fontFamily: font.semibold, fontSize: 30, lineHeight: 36, letterSpacing: -0.9, color: INK },
  titleSmall: { fontSize: 26, lineHeight: 31, letterSpacing: -0.7 },
  ink: {
    width: "100%",
    minHeight: 54,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    backgroundColor: INK,
    // The same light and shadow as the platform's main button.
    boxShadow: BUTTON_DEPTH,
  },
  inkText: { fontFamily: font.semibold, fontSize: 16.5, color: "#ffffff" },
  quiet: { minHeight: 40, alignItems: "center", justifyContent: "center" },
  quietText: { fontFamily: font.medium, fontSize: 15, color: MUTED },
  choice: {
    minHeight: 58,
    borderRadius: 18,
    borderWidth: 1.5,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  choiceText: { fontFamily: font.semibold, fontSize: 16.5, color: INK },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: "#c9ced8", alignItems: "center", justifyContent: "center" },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: BLUE },
  field: { borderRadius: 18, backgroundColor: FIELD, borderWidth: 2, borderColor: "transparent" },
  fieldFocused: { borderColor: BLUE, backgroundColor: "#ffffff" },
  input: { height: 52, paddingHorizontal: 16, paddingVertical: 0, fontFamily: font.regular, fontSize: 17, color: INK },
  eye: { position: "absolute", right: 0, paddingHorizontal: 16, top: 0, bottom: 0, justifyContent: "center" },
  eyeText: { fontFamily: font.medium, fontSize: 15, color: BLUE },
  row: { paddingVertical: 7 },
  rowHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  rowIcon: { width: 20, height: 20 },
  rowTitleBox: { flex: 1, justifyContent: "center", overflow: "visible" },
  // Never squeezed to the (smaller) box: it is scaled down instead.
  rowTitle: {
    flexShrink: 0,
    height: 34,
    fontFamily: font.semibold,
    fontSize: BIG,
    lineHeight: 34,
    letterSpacing: -0.8,
    transformOrigin: "left center",
  },
  rowTextBox: { overflow: "hidden", marginLeft: 32 },
  rowTextMeasure: { position: "absolute", left: 0, right: 0, top: 0, paddingTop: 6 },
  rowText: { fontFamily: font.regular, fontSize: 16, lineHeight: 22, color: MUTED },
});
