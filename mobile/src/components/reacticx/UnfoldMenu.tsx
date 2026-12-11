import { useRef, useState } from "react";
import { Modal, Pressable, Text, View, useWindowDimensions, type HostInstance } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { ChevronDown, X } from "lucide-react-native";
import { font } from "@/theme/tokens";

// Reacticx "Unfold Menu" (MIT, (c) 2026 rit3zh, github.com/rit3zh/glow-ui;
// notice in ./LICENSE), adapted: the pill button itself unfolds into the
// menu card (it grows from the button's own place and size), its label
// handing off to the card's title, then the options arrive one after
// another. Closing folds it back into the button. Options are rows (label
// and a short line) instead of the original's icon grid.

const MORPH = { mass: 0.5, damping: 14, stiffness: 145 };
const ROW = 62;
const HEADER = 56;
const PAD = 8;
const MARGIN = 16;

export type UnfoldColors = {
  /** The button's and the card's fill. */
  surface: string;
  border: string;
  text: string;
  muted: string;
  danger: string;
};

export type UnfoldItem = {
  id: string;
  label: string;
  hint?: string;
  destructive?: boolean;
  onPress: () => void;
};

type Rect = { x: number; y: number; w: number; h: number };

export function UnfoldMenu({
  label,
  title,
  items,
  colors,
}: {
  label: string;
  title: string;
  items: UnfoldItem[];
  colors: UnfoldColors;
}) {
  const reduce = useReducedMotion();
  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const anchor = useRef<HostInstance>(null);
  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState<Rect>({ x: 0, y: 0, w: 0, h: 0 });
  const progress = useSharedValue(0);
  const reveal = useSharedValue(0);

  const panelW = Math.min(screen.width - MARGIN * 2, 360);
  const panelH = HEADER + items.length * ROW + PAD;
  // From the button's left edge, kept on screen; below it unless there's no
  // room, then above.
  const left = Math.min(Math.max(rect.x, MARGIN), screen.width - panelW - MARGIN);
  const fitsBelow = rect.y + panelH < screen.height - insets.bottom - MARGIN;
  const top = fitsBelow ? rect.y : Math.max(insets.top + MARGIN, rect.y + rect.h - panelH);

  const show = () => {
    anchor.current?.measureInWindow((x, y, w, h) => {
      setRect({ x, y, w, h });
      setOpen(true);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      progress.set(reduce ? 1 : withSpring(1, MORPH));
      reveal.set(reduce ? 1 : withDelay(180, withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) })));
    });
  };
  const hide = (then?: () => void) => {
    reveal.set(withTiming(0, { duration: reduce ? 0 : 120 }));
    progress.set(
      reduce
        ? withTiming(0, { duration: 0 }, () => scheduleOnRN(setOpen, false))
        : withSpring(0, { ...MORPH, overshootClamping: true }, (done) => {
            if (done) scheduleOnRN(setOpen, false);
          }),
    );
    then?.();
  };

  const panel = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      transform: [
        { translateX: interpolate(p, [0, 1], [rect.x, left]) },
        { translateY: interpolate(p, [0, 1], [rect.y, top]) },
      ],
      width: interpolate(p, [0, 1], [rect.w, panelW]),
      height: interpolate(p, [0, 1], [rect.h, panelH]),
      borderRadius: interpolate(p, [0, 1], [rect.h / 2, 22]),
    };
  });
  const backdrop = useAnimatedStyle(() => ({ opacity: interpolate(progress.get(), [0, 1], [0, 1], "clamp") }));
  const ghost = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.45], [1, 0], "clamp"),
    transform: [{ scale: interpolate(progress.get(), [0, 1], [1, 0.88]) }],
  }));
  const header = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0.4, 1], [0, 1], "clamp"),
    transform: [{ translateY: interpolate(progress.get(), [0, 1], [-6, 0]) }],
  }));

  const trigger = (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
      <Text numberOfLines={1} style={{ fontFamily: font.medium, fontSize: 14, color: colors.text }}>
        {label}
      </Text>
      <ChevronDown size={16} color={colors.muted} />
    </View>
  );

  return (
    <>
      <Pressable
        ref={anchor}
        onPress={show}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint="Abre las opciones"
        style={{
          minHeight: 44,
          paddingHorizontal: 18,
          borderRadius: 999,
          justifyContent: "center",
          backgroundColor: colors.surface,
          // Hidden while it is the card, so the card seems to come out of it.
          opacity: open ? 0 : 1,
        }}
      >
        {trigger}
      </Pressable>
      <Modal visible={open} transparent animationType="none" statusBarTranslucent onRequestClose={() => hide()}>
        <Animated.View style={[{ position: "absolute", inset: 0, backgroundColor: "rgba(11, 18, 32, 0.28)" }, backdrop]}>
          <Pressable
            style={{ flex: 1 }}
            onPress={() => hide()}
            accessibilityRole="button"
            accessibilityLabel="Cerrar las opciones"
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            {
              position: "absolute",
              left: 0,
              top: 0,
              overflow: "hidden",
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              boxShadow: "0 18px 40px -16px rgba(11, 18, 32, 0.45)",
            },
            panel,
          ]}
        >
          {/* The button's label, fading as the card takes its place. */}
          <Animated.View
            pointerEvents="none"
            style={[{ position: "absolute", left: 0, top: 0, width: rect.w, height: rect.h, justifyContent: "center" }, ghost]}
          >
            {trigger}
          </Animated.View>
          <Animated.View
            style={[
              {
                height: HEADER,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingLeft: 20,
                paddingRight: 6,
                width: panelW,
              },
              header,
            ]}
          >
            <Text style={{ fontFamily: font.semibold, fontSize: 16, color: colors.text }} accessibilityRole="header">
              {title}
            </Text>
            <Pressable
              onPress={() => hide()}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              hitSlop={6}
              style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
            >
              <X size={18} color={colors.muted} />
            </Pressable>
          </Animated.View>
          {items.map((item, i) => (
            <Row
              key={item.id}
              item={item}
              index={i}
              count={items.length}
              width={panelW}
              reveal={reveal}
              colors={colors}
              onPress={() => hide(item.onPress)}
            />
          ))}
        </Animated.View>
      </Modal>
    </>
  );
}

function Row({
  item,
  index,
  count,
  width,
  reveal,
  colors,
  onPress,
}: {
  item: UnfoldItem;
  index: number;
  count: number;
  width: number;
  reveal: SharedValue<number>;
  colors: UnfoldColors;
  onPress: () => void;
}) {
  // Each option gets its own slice of the reveal, a little after the last.
  const style = useAnimatedStyle(() => {
    const startAt = count > 1 ? (index / (count - 1)) * 0.45 : 0;
    const t = interpolate(reveal.get(), [startAt, startAt + 0.55], [0, 1], "clamp");
    return { opacity: t, transform: [{ translateY: (1 - t) * 8 }, { scale: 0.92 + t * 0.08 }] };
  });
  return (
    <Animated.View style={[{ width, paddingHorizontal: PAD }, style]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="menuitem"
        accessibilityHint={item.hint}
        style={({ pressed }) => ({
          height: ROW,
          paddingHorizontal: 12,
          borderRadius: 14,
          justifyContent: "center",
          gap: 2,
          backgroundColor: pressed ? colors.border : "transparent",
        })}
      >
        <Text
          numberOfLines={1}
          style={{ fontFamily: font.semibold, fontSize: 15, color: item.destructive ? colors.danger : colors.text }}
        >
          {item.label}
        </Text>
        {item.hint ? (
          <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 13, color: colors.muted }}>
            {item.hint}
          </Text>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}
