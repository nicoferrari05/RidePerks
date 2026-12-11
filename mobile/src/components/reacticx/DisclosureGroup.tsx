import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  type SharedValue,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { Check, ChevronDown } from "lucide-react-native";
import { font } from "@/theme/tokens";

// Reacticx "Disclosure Group" (MIT, (c) 2026 rit3zh, github.com/rit3zh/glow-ui;
// notice in ./LICENSE), adapted: a row that springs open into its list (the
// chevron turns, the card grows to the list's measured height, the rows
// arrive one after another and give a little when pressed). The original's
// blur behind the list is left out (no expo-blur in the app).

const SPRING = { mass: 0.6, stiffness: 260, damping: 22 };
const ROW = 52;

export type DisclosureColors = { surface: string; line: string; text: string; muted: string; tint: string };

export type DisclosureItem = { id: string; label: string; selected: boolean };

export function DisclosureGroup({
  label,
  value,
  items,
  onSelect,
  busyId,
  colors,
}: {
  label: string;
  value: string;
  items: DisclosureItem[];
  onSelect: (id: string) => void;
  /** The item being switched to, with a spinner. */
  busyId?: string | null;
  colors: DisclosureColors;
}) {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const progress = useSharedValue(0);
  const listHeight = items.length * ROW + 8;

  useEffect(() => {
    // Closing never springs past closed: the spring's overshoot went below
    // 0, the list's height turned negative and it flashed open and shut
    // again (seen on the iPhone, December 10, 2026).
    progress.set(
      reduce ? (open ? 1 : 0) : withSpring(open ? 1 : 0, open ? SPRING : { ...SPRING, overshootClamping: true }),
    );
  }, [open, reduce, progress]);

  const body = useAnimatedStyle(() => ({
    height: interpolate(progress.get(), [0, 1], [0, listHeight], Extrapolation.CLAMP),
  }));
  const chevron = useAnimatedStyle(() => ({
    transform: [{ rotate: interpolate(progress.get(), [0, 1], [0, 180], Extrapolation.CLAMP) + "deg" }],
  }));

  return (
    <View style={{ borderRadius: 22, backgroundColor: colors.surface, overflow: "hidden" }}>
      <Pressable
        onPress={() => {
          void Haptics.selectionAsync();
          setOpen((v) => !v);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={label + ": " + value}
        style={{
          minHeight: 64,
          paddingHorizontal: 18,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: font.regular, fontSize: 13, color: colors.muted }}>{label}</Text>
          <Text numberOfLines={1} style={{ fontFamily: font.semibold, fontSize: 16, color: colors.text }}>
            {value}
          </Text>
        </View>
        <Animated.View style={chevron}>
          <ChevronDown size={20} color={colors.muted} />
        </Animated.View>
      </Pressable>
      <Animated.View style={[{ overflow: "hidden" }, body]} accessibilityElementsHidden={!open}>
        <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 4 }}>
          {items.map((item, i) => (
            <Row
              key={item.id}
              item={item}
              index={i}
              count={items.length}
              progress={progress}
              busy={busyId === item.id}
              colors={colors}
              onPress={() => {
                if (item.selected) return setOpen(false);
                void Haptics.selectionAsync();
                onSelect(item.id);
              }}
            />
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

function Row({
  item,
  index,
  count,
  progress,
  busy,
  colors,
  onPress,
}: {
  item: DisclosureItem;
  index: number;
  count: number;
  progress: SharedValue<number>;
  busy: boolean;
  colors: DisclosureColors;
  onPress: () => void;
}) {
  const pressed = useSharedValue(0);
  const style = useAnimatedStyle(() => {
    const start = (index / Math.max(count, 1)) * 0.4;
    const t = interpolate(progress.get(), [start, start + 0.6], [0, 1], "clamp");
    return {
      opacity: t,
      transform: [{ translateY: (1 - t) * -6 }, { scale: 1 - pressed.get() * 0.03 }],
    };
  });
  return (
    <Animated.View style={style}>
      <Pressable
        onPress={onPress}
        onPressIn={() => pressed.set(withSpring(1, SPRING))}
        onPressOut={() => pressed.set(withSpring(0, SPRING))}
        accessibilityRole="button"
        accessibilityState={{ selected: item.selected, busy }}
        style={{ height: ROW, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", gap: 12 }}
      >
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            fontFamily: item.selected ? font.semibold : font.regular,
            fontSize: 15,
            color: colors.text,
          }}
        >
          {item.label}
        </Text>
        {busy ? (
          <ActivityIndicator size="small" color={colors.muted} />
        ) : item.selected ? (
          <Check size={18} color={colors.tint} strokeWidth={2.5} />
        ) : null}
      </Pressable>
    </Animated.View>
  );
}
