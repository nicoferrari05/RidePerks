import { createContext, use, useCallback, useEffect, useId, useState, type ReactNode, type Ref } from "react";
import { CheckBox } from "@/components/reacticx/CheckBox";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  measure,
  useAnimatedRef,
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ClockStyle } from "@/components/platform/ClockStyle";
import { useIsFocused } from "expo-router";
import * as Haptics from "expo-haptics";
import { ChevronLeft } from "lucide-react-native";
import { GlassView } from "expo-glass-effect";
import { LinearGradient } from "expo-linear-gradient";
import { MeshGradient } from "./reacticx/MeshGradient";
import { DiaText } from "./reacticx/DiaText";
import { PressScale } from "./PressScale";
import { CSS_EASE_OUT, SWAP_IN } from "./motion";
import { BrandLockup } from "./auth";
import { liquidGlass } from "./platform/Glass";
import { KEYBOARD_ROOM } from "./keyboard";
import { auth, font } from "@/theme/tokens";

// The sign-in, sign-up, recovery and welcome screens (December 9, 2026):
// a white page with the brand's moving blue mesh rising from the bottom as a
// dome (Reacticx Mesh Gradient), the user's reference being a wallet app's
// start screen. The top keeps the big, calm part (a rotating word, a
// question); the dome holds the action. Nothing scrolls: when the keyboard
// opens, the dome rides up on it, the top gives way and the parts marked
// <KeyboardFold> fold shut, so the field being typed in always shows.

const BLUE = "#0066cc";
/** How far above its content the dome's middle starts (the haze above it). */
const RISE = 88;
/** How much lower the dome's sides sit than its middle. */
const CURVE = 40;

export const scene = {
  white: "#ffffff",
  soft: "rgba(255, 255, 255, 0.96)",
  faint: "rgba(255, 255, 255, 0.64)",
  glass: "rgba(255, 255, 255, 0.1)",
  glassLine: "rgba(255, 255, 255, 0.3)",
  ink: auth.text,
  muted: auth.muted,
};

type FoldContext = {
  fold: SharedValue<number>;
  register: (id: string, height: number) => void;
};
const Folds = createContext<FoldContext | null>(null);

/** The top bar's height and the least white the hero keeps above the dome. */
const TOP_BAR = 48;
const HERO_MIN = RISE * 0.55 + 16;

/**
 * The whole screen. `top` is the bar at the top (a back button or the logo,
 * and something on the right); `hero` fills the white part; `children` go in
 * the dome. Nothing scrolls: when the dome doesn't fit (the keyboard is up,
 * or a small phone), the parts wrapped in <KeyboardFold> fold shut. `keepHero` keeps the hero while the keyboard is open, if
 * there is room for it (otherwise it fades as the keyboard rises).
 */
export function AuthScene({
  top,
  hero,
  keepHero = false,
  children,
}: {
  top?: ReactNode;
  hero?: ReactNode;
  keepHero?: boolean;
  children: ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const keyboard = useReanimatedKeyboardAnimation();
  const panel = useAnimatedRef<Animated.View>();
  const edge = useSharedValue(-1);
  const fold = useSharedValue(0);
  const foldTotal = useSharedValue(0);
  const heroRoom = useSharedValue(1000);
  const bottom = insets.bottom + 14;
  const above = insets.top + 8 + TOP_BAR;

  const [folds] = useState(() => new Map<string, number>());
  const register = useCallback(
    (id: string, h: number) => {
      if (h <= 0) folds.delete(id);
      else folds.set(id, h);
      let sum = 0;
      folds.forEach((v) => (sum += v));
      foldTotal.set(sum);
    },
    [folds, foldTotal],
  );

  // Every frame, on the UI thread: how much has to fold for the dome to fit
  // above the keyboard, and where the dome's edge goes (at once while the
  // keyboard moves, so they travel together; easing in after a change).
  useFrameCallback(() => {
    const box = measure(panel);
    if (!box) return;
    const pad = Math.max(bottom, -keyboard.height.value + 12 + KEYBOARD_ROOM * keyboard.progress.value);
    const full = box.height + fold.value * foldTotal.value;
    const room = height - above - pad - HERO_MIN;
    const deficit = Math.max(0, full - room);
    // All or nothing: a headline folded only part way left the top of its
    // letters showing above the fields (seen on the iPhone, December 9,
    // 2026), so once anything has to give, the folds close all the way.
    let shut = deficit > 1 && foldTotal.value > 0 ? 1 : 0;
    // Hysteresis: once folded for the keyboard, stay folded until it closes
    // or there is clearly room (60 px). The letter keyboard's height moves a
    // little as you type (predictions bar, shift), and reopening on each key
    // made the headline flicker (PIN field, December 10, 2026).
    if (keyboard.progress.value > 0.5 && fold.value > 0.5 && deficit > -60) shut = 1;
    fold.value += (shut - fold.value) * 0.3;
    if (Math.abs(shut - fold.value) < 0.002) fold.value = shut;
    heroRoom.value = height - above - pad - box.height;
    const target = box.pageY - RISE;
    const moving = keyboard.progress.value > 0.001 && keyboard.progress.value < 0.999;
    if (edge.value < 0 || moving) edge.value = target;
    else edge.value += (target - edge.value) * 0.16;
  });

  const lift = useAnimatedStyle(() => ({
    paddingBottom: Math.max(bottom, -keyboard.height.value + 12 + KEYBOARD_ROOM * keyboard.progress.value),
  }));
  const heroStyle = useAnimatedStyle(() => {
    const roomy = interpolate(heroRoom.value, [HERO_MIN + 40, HERO_MIN + 110], [0, 1], Extrapolation.CLAMP);
    const typing = interpolate(keyboard.progress.value, [0, 0.6], [1, 0], Extrapolation.CLAMP);
    return { opacity: keepHero ? roomy : Math.min(roomy, typing) };
  });

  return (
    <View style={styles.screen}>
      <ClockStyle style="dark" />
      <MeshGradient
        width={width}
        height={height}
        edge={edge}
        curve={CURVE}
        animated={focused}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View style={[styles.column, { paddingTop: insets.top + 8 }, lift]}>
        <View style={styles.top}>{top ?? <BrandLockup />}</View>
        <Animated.View style={[styles.hero, { paddingBottom: RISE * 0.55 }, heroStyle]}>{hero}</Animated.View>
        <Animated.View ref={panel} style={styles.panel}>
          <SceneShade style={styles.shade} />
          <Folds value={{ fold, register }}>{children}</Folds>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/**
 * A shade of the brand's deep blue under the dome's words. The mesh moves and
 * has pale patches: on them small white text read at 2.3 to 3 of the 4.5 it
 * needs (December 23, 2026). It starts clear, inside the dome, so it shows no
 * edge.
 */
export function SceneShade({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={["rgba(0, 84, 190, 0)", "rgba(0, 84, 190, 0.46)", "rgba(0, 84, 190, 0.58)", "rgba(0, 84, 190, 0.5)"]}
      locations={[0, 0.1, 0.26, 1]}
      style={style}
    />
  );
}

/** Folds shut, all the way, when the dome needs the room (a headline, a secondary link). */
export function KeyboardFold({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const ctx = use(Folds);
  const id = useId();
  const natural = useSharedValue(0);
  const zero = useSharedValue(0);
  const fold = ctx?.fold ?? zero;
  const register = ctx?.register;
  useEffect(() => () => register?.(id, 0), [register, id]);
  const folded = useAnimatedStyle(() => {
    if (natural.value === 0) return {};
    return {
      height: natural.value * (1 - fold.value),
      opacity: interpolate(fold.value, [0, 0.35], [1, 0], Extrapolation.CLAMP),
    };
  });
  return (
    <Animated.View style={[{ overflow: "hidden" }, folded]}>
      <View
        style={style}
        onLayout={(e: LayoutChangeEvent) => {
          natural.value = e.nativeEvent.layout.height;
          register?.(id, e.nativeEvent.layout.height);
        }}
      >
        {children}
      </View>
    </Animated.View>
  );
}

/** The round back button for the top bar. */
export function BackButton({ onPress, label = "Volver" }: { onPress: () => void; label?: string }) {
  return (
    <PressScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.back}>
      <ChevronLeft size={22} color={scene.ink} strokeWidth={2} />
    </PressScale>
  );
}

/** The dome's headline, in white. */
export function SceneTitle({ children, size = "large" }: { children: ReactNode; size?: "large" | "medium" }) {
  return (
    <Text style={[styles.title, size === "medium" && styles.titleMedium]} accessibilityRole="header">
      {children}
    </Text>
  );
}

/** The start screen's headline: a band of colour sweeps across it as it appears (Reacticx Dia Text). */
export function SceneSweepTitle({ children }: { children: string }) {
  return <DiaText text={children} baseColor="#ffffff" textStyle={styles.title} />;
}

export function SceneText({ children }: { children: ReactNode }) {
  return <Text style={styles.text}>{children}</Text>;
}

/** A big dark question for the white part (sign-up steps, recovery). */
export function HeroTitle({ title, text }: { title: string; text?: string }) {
  return (
    <View style={styles.heroTitle}>
      <Text style={styles.heroTitleText} accessibilityRole="header" adjustsFontSizeToFit numberOfLines={3}>
        {title}
      </Text>
      {text ? <Text style={styles.heroText}>{text}</Text> : null}
    </View>
  );
}

/**
 * A field on the blue. On iOS 26+ it is Liquid Glass tinted near white with
 * dark text, like the main button (clear glass with white text was tried
 * first, December 9, 2026: the glass brightened the blue behind it to cyan
 * and the white text washed out); elsewhere a white field.
 */
export function SceneField({
  label,
  password = false,
  secretName = "contraseña",
  ref,
  ...input
}: TextInputProps & {
  /** Shown above the field; leave out on sign-in, where the placeholder says it. */
  label?: string;
  password?: boolean;
  secretName?: string;
  ref?: Ref<TextInputInstance>;
}) {
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const glass = liquidGlass;
  const field = (
    <>
      <TextInput
        {...input}
        ref={ref}
        secureTextEntry={password && !visible}
        placeholderTextColor={glass ? "#5f6878" : "#697081"}
        selectionColor={BLUE}
        cursorColor={BLUE}
        accessibilityLabel={label ?? input.placeholder}
        onFocus={(e) => {
          setFocused(true);
          input.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          input.onBlur?.(e);
        }}
        style={[styles.input, password && { paddingRight: 52 }]}
      />
      {password && (
        <Pressable
          onPress={() => setVisible((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={(visible ? "Ocultar " : "Mostrar ") + secretName}
          hitSlop={8}
          style={({ pressed }) => [styles.eye, { opacity: pressed ? 0.5 : 1 }]}
        >
          <Animated.Text key={visible ? "off" : "on"} entering={SWAP_IN} style={styles.eyeText}>
            {visible ? "Ocultar" : "Ver"}
          </Animated.Text>
        </Pressable>
      )}
    </>
  );
  return (
    <View style={styles.fieldWrap}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      {glass ? (
        <GlassView
          glassEffectStyle="regular"
          colorScheme="light"
          tintColor={focused ? "rgba(255, 255, 255, 0.94)" : "rgba(255, 255, 255, 0.8)"}
          style={styles.fieldGlass}
        >
          {field}
        </GlassView>
      ) : (
        <View style={[styles.field, focused && styles.fieldFocused]}>{field}</View>
      )}
    </View>
  );
}

/**
 * The dome's buttons. On iOS 26+ they are Apple's own Liquid Glass (the
 * main one tinted white, the second one clear), reacting to touch like the
 * system's; elsewhere a white pill and a frosted one. Label centred, no
 * icon (the user's call, December 9, 2026).
 */
function ScenePill({
  kind,
  label,
  disabled = false,
  busy = false,
  onPress,
}: {
  kind: "primary" | "secondary";
  label: string;
  disabled?: boolean;
  busy?: boolean;
  onPress: () => void;
}) {
  const primary = kind === "primary";
  const text = (
    <Text style={primary ? styles.primaryText : styles.secondaryText} numberOfLines={1}>
      {label}
    </Text>
  );
  const a11y = {
    accessibilityRole: "button" as const,
    accessibilityLabel: label,
    accessibilityState: { disabled, busy },
    disabled,
    onPress,
  };
  if (liquidGlass)
    return (
      <Pressable {...a11y} style={disabled ? styles.dimmed : undefined}>
        <GlassView
          glassEffectStyle={primary ? "regular" : "clear"}
          isInteractive
          colorScheme="light"
          tintColor={primary ? "rgba(255, 255, 255, 0.82)" : "rgba(255, 255, 255, 0.1)"}
          style={styles.glassPill}
        >
          {text}
        </GlassView>
      </Pressable>
    );
  return (
    <PressScale {...a11y} style={[primary ? styles.primary : styles.secondary, disabled && styles.dimmed]}>
      {text}
    </PressScale>
  );
}

/** The main action. */
export function ScenePrimary({
  label,
  pendingLabel = "Un momento…",
  pending = false,
  disabled = false,
  onPress,
}: {
  label: string;
  pendingLabel?: string;
  pending?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <ScenePill
      kind="primary"
      label={pending ? pendingLabel : label}
      disabled={pending || disabled}
      busy={pending}
      onPress={onPress}
    />
  );
}

/** The second action. */
export function SceneSecondary({ label, onPress }: { label: string; onPress: () => void }) {
  return <ScenePill kind="secondary" label={label} onPress={onPress} />;
}

/** A quiet white link ("Olvidé mi contraseña"). */
export function SceneLink({
  children,
  onPress,
  strong,
}: {
  children: ReactNode;
  onPress: () => void;
  /** The part in bold ("Crea tu cuenta"). */
  strong?: string;
}) {
  return (
    <Text style={styles.link} onPress={onPress} accessibilityRole="link" suppressHighlighting>
      {children}
      {strong ? <Text style={styles.linkStrong}> {strong}</Text> : null}
    </Text>
  );
}

/** A checkbox with its sentence, white on the blue. */
export function SceneCheckbox({
  checked,
  onChange,
  label,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  children: ReactNode;
}) {
  const flip = () => {
    void Haptics.selectionAsync();
    onChange(!checked);
  };
  return (
    <View style={styles.check}>
      <Pressable
        onPress={flip}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={label}
        hitSlop={10}
      >
        {/* Reacticx Check Box: the tick draws itself (December 10, 2026). */}
        <View style={{ marginTop: 1 }}>
          <CheckBox checked={checked} size={24} color="#ffffff" tickColor={BLUE} borderColor="rgba(255, 255, 255, 0.8)" />
        </View>
      </Pressable>
      <Text style={styles.checkText} onPress={flip} suppressHighlighting>
        {children}
      </Text>
    </View>
  );
}

/** Pills for a short choice (the driver's platform), white on the blue. */
export function ScenePills<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | "";
  options: { id: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.pills} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((o) => {
          const on = o.id === value;
          return (
            <PressScale
              key={o.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => {
                void Haptics.selectionAsync();
                onChange(o.id);
              }}
              style={[styles.pill, on && styles.pillOn]}
            >
              <Text style={[styles.pillText, on && styles.pillTextOn]}>{o.label}</Text>
            </PressScale>
          );
        })}
      </View>
    </View>
  );
}

/** Steps as short bars (sign-up, welcome). */
export function StepBars({ count, index, tone = "ink" }: { count: number; index: number; tone?: "ink" | "white" }) {
  const on = tone === "white" ? "#ffffff" : scene.ink;
  const off = tone === "white" ? "rgba(255, 255, 255, 0.3)" : "rgba(11, 18, 32, 0.12)";
  return (
    <View
      style={styles.steps}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={"Paso " + (index + 1) + " de " + count}
    >
      {Array.from({ length: count }, (_, i) => (
        <Animated.View
          key={i}
          style={{
            width: i === index ? 22 : 8,
            height: 8,
            borderRadius: 999,
            backgroundColor: i <= index ? on : off,
            transitionProperty: ["width", "backgroundColor"],
            transitionDuration: 260,
            transitionTimingFunction: CSS_EASE_OUT,
          }}
        />
      ))}
    </View>
  );
}

const ROW = 64;
const STEP_MS = 2200;

/**
 * The reference's rotating word: one word in ink, the ones before and after
 * faint, turning every couple of seconds. Type only, no icons (the user's
 * call, December 9, 2026). Still (on the first word) with reduced motion.
 */
export function WordCarousel({ words }: { words: string[] }) {
  const reduce = useReducedMotion();
  const focused = useIsFocused();
  const pos = useSharedValue(0);
  const [area, setArea] = useState(0);
  const scale = area ? Math.min(1, area / (ROW * 3.2)) : 1;

  useEffect(() => {
    if (reduce || !focused) return;
    const id = setInterval(() => {
      pos.value = withTiming(Math.round(pos.value) + 1, {
        duration: 760,
        easing: Easing.bezier(0.65, 0, 0.2, 1),
      });
    }, STEP_MS);
    return () => clearInterval(id);
  }, [reduce, focused, pos]);

  return (
    <View
      style={styles.carousel}
      onLayout={(e) => setArea(e.nativeEvent.layout.height)}
      accessible
      accessibilityLabel={words.join(", ")}
    >
      {area > ROW * 1.6 && (
        <View style={{ height: ROW, transform: [{ scale }] }} importantForAccessibility="no-hide-descendants">
          {words.map((word, i) => (
            <CarouselRow key={word} word={word} index={i} count={words.length} pos={pos} />
          ))}
        </View>
      )}
    </View>
  );
}

function CarouselRow({
  word,
  index,
  count,
  pos,
}: {
  word: string;
  index: number;
  count: number;
  pos: SharedValue<number>;
}) {
  const row = useAnimatedStyle(() => {
    // Distance from the middle, wrapped so the list loops.
    let d = (index - pos.value) % count;
    if (d < -count / 2) d += count;
    if (d >= count / 2) d -= count;
    const a = Math.abs(d);
    return {
      opacity: interpolate(a, [0, 1, 1.7], [1, 0.14, 0], Extrapolation.CLAMP),
      transform: [{ translateY: d * ROW * 1.05 }, { scale: interpolate(a, [0, 1], [1, 0.94], Extrapolation.CLAMP) }],
    };
  });
  return (
    <Animated.View style={[styles.carouselRow, row]}>
      <Text style={styles.carouselText} numberOfLines={1}>
        {word}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#ffffff", overflow: "hidden" },
  column: { flex: 1 },
  top: {
    minHeight: 48,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  hero: { flex: 1, minHeight: 0, overflow: "hidden", justifyContent: "center" },
  panel: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    paddingHorizontal: 24,
    gap: 14,
  },
  // From inside the dome's edge (it's 48 above at the sides) to under the
  // home bar, and as wide as any screen.
  shade: { position: "absolute", top: -44, bottom: -90, left: -600, right: -600 },
  back: {
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f3f5f9",
  },
  title: {
    fontFamily: font.semibold,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -1.1,
    color: "#ffffff",
  },
  titleMedium: { fontSize: 28, lineHeight: 32, letterSpacing: -0.8 },
  text: {
    fontFamily: font.regular,
    fontSize: 15.5,
    lineHeight: 22,
    color: scene.soft,
  },
  heroTitle: {
    paddingHorizontal: 24,
    gap: 10,
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
  },
  heroTitleText: {
    fontFamily: font.semibold,
    fontSize: 36,
    lineHeight: 40,
    letterSpacing: -1.2,
    color: scene.ink,
  },
  heroText: {
    fontFamily: font.regular,
    fontSize: 16,
    lineHeight: 23,
    color: scene.muted,
  },
  fieldWrap: { gap: 7 },
  fieldLabel: {
    fontFamily: font.medium,
    fontSize: 14,
    lineHeight: 18,
    color: scene.soft,
  },
  field: {
    borderRadius: 18,
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    borderWidth: 2,
    borderColor: "transparent",
    boxShadow: "0 6px 18px rgba(0, 38, 92, 0.16)",
  },
  fieldFocused: {
    borderColor: "#ffffff",
    backgroundColor: "#ffffff",
    boxShadow: "0 0 0 4px rgba(255, 255, 255, 0.32), 0 6px 18px rgba(0, 38, 92, 0.16)",
  },
  input: {
    // A fixed height rather than a lineHeight: iOS shifts single-line text
    // inside a TextInput that has one.
    height: 52,
    paddingHorizontal: 16,
    paddingVertical: 0,
    fontFamily: font.regular,
    fontSize: 16,
    color: scene.ink,
  },
  eye: {
    position: "absolute",
    right: 0,
    paddingHorizontal: 14,
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
  eyeText: { fontFamily: font.medium, fontSize: 14, color: BLUE },
  fieldGlass: { borderRadius: 18, overflow: "hidden" },
  primary: {
    width: "100%",
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    borderRadius: 999,
    backgroundColor: "#ffffff",
    boxShadow: "0 12px 28px rgba(0, 38, 92, 0.24)",
  },
  primaryText: {
    fontFamily: font.semibold,
    fontSize: 16.5,
    lineHeight: 22,
    color: scene.ink,
  },
  secondary: {
    width: "100%",
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    borderRadius: 999,
    backgroundColor: scene.glass,
    borderWidth: 1,
    borderColor: scene.glassLine,
  },
  secondaryText: {
    fontFamily: font.semibold,
    fontSize: 16.5,
    lineHeight: 22,
    color: "#ffffff",
  },
  glassPill: {
    width: "100%",
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    borderRadius: 999,
  },
  dimmed: { opacity: 0.6 },
  link: {
    fontFamily: font.regular,
    fontSize: 14.5,
    lineHeight: 20,
    color: scene.soft,
    // A finger's height without moving anything around it.
    paddingVertical: 12,
    marginVertical: -12,
  },
  linkStrong: { fontFamily: font.semibold, color: "#ffffff" },
  check: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  box: {
    width: 24,
    height: 24,
    marginTop: 1,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.8)",
    borderRadius: 7,
  },
  boxOn: { backgroundColor: "#ffffff", borderColor: "#ffffff" },
  checkText: {
    flex: 1,
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 21,
    color: scene.soft,
  },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    minHeight: 42,
    paddingHorizontal: 16,
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: scene.glass,
    borderWidth: 1,
    borderColor: scene.glassLine,
  },
  pillOn: { backgroundColor: "#ffffff", borderColor: "#ffffff" },
  pillText: { fontFamily: font.medium, fontSize: 14.5, color: "#ffffff" },
  pillTextOn: { color: scene.ink },
  steps: { flexDirection: "row", gap: 6, alignItems: "center" },
  carousel: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 32,
    overflow: "hidden",
  },
  carouselRow: {
    position: "absolute",
    left: 0,
    right: 0,
    height: ROW,
    flexDirection: "row",
    alignItems: "center",
  },
  carouselText: {
    fontFamily: font.semibold,
    fontSize: 46,
    lineHeight: ROW,
    letterSpacing: -1.6,
    color: scene.ink,
  },
});
