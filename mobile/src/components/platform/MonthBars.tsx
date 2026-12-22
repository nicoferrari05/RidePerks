import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { EASE_OUT } from "@/components/motion";
import { money } from "@/lib/format";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// What was saved each month, the last six (Actividad, December 22, 2026).
// One series in the brand's blue. Tapping a month picks it: its bar stays
// full and the rest step back, and the page shows that month alone.

export type Month = { key: string; label: string; name: string; total: number };

const HEIGHT = 72;

function Bar({ share, delay, faded }: { share: number; delay: number; faded: boolean }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const up = useSharedValue(reduce ? 1 : 0);
  const strong = useSharedValue(faded ? 0.32 : 1);
  useEffect(() => {
    if (!reduce) up.set(withDelay(delay, withTiming(1, { duration: 520, easing: EASE_OUT })));
  }, [delay, reduce, up]);
  useEffect(() => {
    strong.set(withTiming(faded ? 0.32 : 1, { duration: 180 }));
  }, [faded, strong]);
  const tall = Math.max(3, Math.round(share * HEIGHT));
  const style = useAnimatedStyle(() => ({ opacity: strong.get(), transform: [{ translateY: (1 - up.get()) * tall }] }));
  return (
    // Rises out of the baseline: it slides inside a clipped column.
    <View style={{ width: "100%", height: HEIGHT, justifyContent: "flex-end", overflow: "hidden" }}>
      <Animated.View
        style={[{ height: tall, borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: share > 0 ? c.chartBar : c.surface2 }, style]}
      />
    </View>
  );
}

export function MonthBars({
  months,
  selected,
  onSelect,
}: {
  months: Month[];
  selected: string | null;
  onSelect: (key: string | null) => void;
}) {
  const { c } = useTheme();
  const top = Math.max(...months.map((m) => m.total), 0.01);
  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
      {months.map((m, i) => {
        const on = selected === m.key;
        return (
          <Pressable
            key={m.key}
            onPress={() => {
              void Haptics.selectionAsync();
              onSelect(on ? null : m.key);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={m.name + ": " + money(m.total)}
            style={{ flex: 1, alignItems: "center", gap: 7, paddingTop: 14 }}
          >
            <View style={{ width: "100%", maxWidth: 30 }}>
              <Bar share={m.total / top} delay={i * 45} faded={selected !== null && !on} />
            </View>
            <Text style={{ fontFamily: on ? font.semibold : font.regular, fontSize: 13, lineHeight: 17, color: on ? c.text : c.muted }}>{m.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
