// Bouncy accordion: rows that sit together as one rounded group; opening a
// row lifts it out into its own card (the gap opens and the corners round
// on a slightly bouncy spring), its answer unfolds, and the chevron flips.
//
// Adapted from Reacticx's "Bouncy Accordion"
// (https://reacticx.com/components/bouncy-accordion), MIT License,
// Copyright (c) 2026 rit3zh; see ./LICENSE. Changes: the platform's colours
// (the soft gray cards of `.rp-app`), Geist, a lucide chevron instead of
// @expo/vector-icons, a selection haptic, reduced motion (no spring, a
// quick fade), and single items (one disclosure) use the same component.
// Shared values use .get()/.set().

import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { Pressable, Text, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type WithSpringConfig,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { ChevronDown } from "lucide-react-native";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Reacticx's springs. Height is a layout value, so it stays nearly
// critically damped (overshoot there reads as a blank flash); the gap,
// corners and chevron carry the bounce.
const ROW_SPRING: WithSpringConfig = { duration: 550, dampingRatio: 0.62 };
const OPEN_SPRING: WithSpringConfig = { duration: 520, dampingRatio: 0.9 };
const CLOSE_SPRING: WithSpringConfig = { duration: 440, dampingRatio: 1 };
const CHEVRON_SPRING: WithSpringConfig = { duration: 420, dampingRatio: 0.72 };
const QUICK = { duration: 180, easing: Easing.bezier(0.23, 1, 0.32, 1) };
const GAP = 10;
const RADIUS = 22;

type RootCtx = { active: string | null; toggle: (value: string) => void; plain: boolean };
type ItemCtx = { open: boolean; toggle: () => void };
const RootContext = createContext<RootCtx | null>(null);
const ItemContext = createContext<ItemCtx | null>(null);

type ItemLayout = { open?: boolean; startsGroup?: boolean; endsGroup?: boolean; separated?: boolean };

/** The group. One row open at a time; tapping it again closes it. `plain`:
 * no cards, rows split by hairlines like a settings list (`.rp-menu`). */
function Root({ children, style, plain = false }: { children: ReactNode; style?: StyleProp<ViewStyle>; plain?: boolean }) {
  const [active, setActive] = useState<string | null>(null);
  const toggle = useCallback((value: string) => {
    void Haptics.selectionAsync();
    setActive((current) => (current === value ? null : value));
  }, []);
  const ctx = useMemo(() => ({ active, toggle, plain }), [active, toggle, plain]);
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<ItemProps & ItemLayout>[];
  const openIndex = items.findIndex((el) => el.props.value === active);
  return (
    <RootContext value={ctx}>
      <View style={style}>
        {items.map((el, i) => {
          const open = i === openIndex;
          const prevOpen = openIndex === i - 1;
          const nextOpen = openIndex === i + 1;
          return cloneElement(el, {
            open,
            startsGroup: open || i === 0 || prevOpen,
            endsGroup: open || i === items.length - 1 || nextOpen,
            separated: i > 0 && (open || prevOpen),
          });
        })}
      </View>
    </RootContext>
  );
}

type ItemProps = { value: string; children: ReactNode };

function Item({ value, children, open = false, startsGroup = true, endsGroup = true, separated = false }: ItemProps & ItemLayout) {
  const root = use(RootContext);
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const top = useSharedValue(startsGroup ? RADIUS : 0);
  const bottom = useSharedValue(endsGroup ? RADIUS : 0);
  const gap = useSharedValue(separated ? GAP : 0);

  useEffect(() => {
    const to = (v: number) => (reduce ? withTiming(v, QUICK) : withSpring(v, ROW_SPRING));
    top.set(to(startsGroup ? RADIUS : 0));
    bottom.set(to(endsGroup ? RADIUS : 0));
    gap.set(to(separated ? GAP : 0));
  }, [startsGroup, endsGroup, separated, reduce, top, bottom, gap]);

  const wrap = useAnimatedStyle(() => ({ marginTop: Math.max(0, gap.get()) }));
  const card = useAnimatedStyle(() => {
    const t = Math.max(0, top.get());
    const b = Math.max(0, bottom.get());
    return { borderTopLeftRadius: t, borderTopRightRadius: t, borderBottomLeftRadius: b, borderBottomRightRadius: b };
  });

  const toggle = useCallback(() => root?.toggle(value), [root, value]);
  const ctx = useMemo(() => ({ open, toggle }), [open, toggle]);
  if (root?.plain)
    return (
      <ItemContext value={ctx}>
        <View style={{ borderBottomWidth: 1, borderBottomColor: c.line }}>{children}</View>
      </ItemContext>
    );
  return (
    <ItemContext value={ctx}>
      <Animated.View style={wrap}>
        <Animated.View style={[{ overflow: "hidden", backgroundColor: c.surface }, card]}>
          {children}
          {/* Hairline between rows of one group. */}
          {!endsGroup ? (
            <View style={{ position: "absolute", left: 20, right: 20, bottom: 0, height: 1, backgroundColor: c.line }} />
          ) : null}
        </Animated.View>
      </Animated.View>
    </ItemContext>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The row: a title, an optional trailing value, the chevron. */
function Trigger({ title, value, icon }: { title: string; value?: string; icon?: ReactNode }) {
  const item = use(ItemContext)!;
  const pad = use(RootContext)?.plain ? 0 : 20;
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const turn = useSharedValue(item.open ? 1 : 0);
  const pressed = useSharedValue(0);
  useEffect(() => {
    turn.set(reduce ? withTiming(item.open ? 1 : 0, QUICK) : withSpring(item.open ? 1 : 0, CHEVRON_SPRING));
  }, [item.open, reduce, turn]);
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: interpolate(turn.get(), [0, 1], [0, 180]) + "deg" }] }));
  // Reacticx's press: the row swells a touch while held (1.02).
  const press = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(pressed.get(), [0, 1], [1, 1.0221]) }] }));
  return (
    <AnimatedPressable
      onPress={item.toggle}
      onPressIn={() => {
        if (!reduce) pressed.set(withTiming(1, { duration: 120 }));
      }}
      onPressOut={() => pressed.set(withSpring(0, { duration: 300, dampingRatio: 0.8 }))}
      accessibilityRole="button"
      accessibilityState={{ expanded: item.open }}
      accessibilityLabel={value ? title + ", " + value : title}
      style={[
        { minHeight: 60, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: pad, paddingVertical: 14 },
        press,
      ]}
    >
      {icon ? <View style={{ width: 24, alignItems: "center" }}>{icon}</View> : null}
      <Text style={{ flex: 1, fontFamily: font.medium, fontSize: 16, lineHeight: 22, color: c.text }}>{title}</Text>
      {value ? <Text style={{ fontFamily: font.regular, fontSize: 14.7, color: c.muted }}>{value}</Text> : null}
      <Animated.View style={chevron}>
        <ChevronDown size={18} color={c.muted} />
      </Animated.View>
    </AnimatedPressable>
  );
}

/** What unfolds. Plain text is set as the muted answer style. */
function Content({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const item = use(ItemContext)!;
  const pad = use(RootContext)?.plain ? 0 : 20;
  const { c } = useTheme();
  return (
    <Collapse open={item.open} style={[{ paddingHorizontal: pad, paddingBottom: 18 }, style]}>
      {typeof children === "string" ? (
        <Text style={{ fontFamily: font.regular, fontSize: 15, lineHeight: 22.5, color: c.muted }}>{children}</Text>
      ) : (
        children
      )}
    </Collapse>
  );
}

/**
 * The accordion's unfold on its own, for anything that opens in place
 * ("Calificar este uso"): the height springs to the content (no overshoot,
 * which on a height reads as a blank flash), the content fades in over the
 * first 180ms and out as quickly. Children stay mounted while closed only
 * once they have been opened, so a closed form costs nothing.
 */
export function Collapse({
  open,
  children,
  style,
}: {
  open: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotion();
  const height = useSharedValue(0);
  const opacity = useSharedValue(open ? 1 : 0);
  const [natural, setNatural] = useState(0);
  const [visited, setVisited] = useState(open);
  if (open && !visited) setVisited(true);
  const ready = useRef(false);
  const wasOpen = useRef(open);

  const measure = useCallback((e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h > 0) setNatural((prev) => (Math.abs(prev - h) > 0.5 ? h : prev));
  }, []);

  useEffect(() => {
    if (natural <= 0) return;
    const target = open ? natural : 0;
    if (!ready.current) {
      ready.current = true;
      wasOpen.current = open;
      // First measurement: open from nothing if it was opened just now.
      if (open && !reduce) {
        height.set(withSpring(target, OPEN_SPRING));
        opacity.set(withTiming(1, QUICK));
      } else {
        height.set(target);
        opacity.set(open ? 1 : 0);
      }
      return;
    }
    if (wasOpen.current !== open) {
      wasOpen.current = open;
      height.set(reduce ? target : withSpring(target, open ? OPEN_SPRING : CLOSE_SPRING));
      opacity.set(withTiming(open ? 1 : 0, QUICK));
    } else if (open) height.set(withSpring(target, OPEN_SPRING));
  }, [open, natural, reduce, height, opacity]);

  const box = useAnimatedStyle(() => ({ height: Math.max(0, height.get()) }));
  const body = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  if (!visited) return null;
  return (
    <Animated.View
      style={[{ overflow: "hidden" }, box]}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? "auto" : "no-hide-descendants"}
      pointerEvents={open ? "auto" : "none"}
    >
      <Animated.View onLayout={measure} style={[{ position: "absolute", left: 0, right: 0, top: 0 }, body, style]}>
        {children}
      </Animated.View>
    </Animated.View>
  );
}

export const BouncyAccordion = { Root, Item, Trigger, Content };
