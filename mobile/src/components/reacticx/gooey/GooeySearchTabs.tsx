import { useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, View, type TextInputInstance } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { Search, X } from "lucide-react-native";
import { font } from "@/theme/tokens";
import { GooeyBlobs } from "./GooeyBlobs";

// Reacticx "Gooey Search Tabs" (MIT, (c) 2026 rit3zh, github.com/rit3zh/glow-ui;
// notice in ../LICENSE), adapted: the full row is a search circle and the
// tabs; tapping the circle stretches it into a search field while the tabs
// shrink into a close circle, the two pills melting into each other on the
// way (GooeyBlobs). Closing clears the search.

const HEIGHT = 48;
const GAP = 10;
const SPRING = { damping: 18, stiffness: 200, mass: 0.9 };
const INDICATOR_SPRING = { damping: 30, stiffness: 150, mass: 0.5 };

export type GooeyColors = {
  /** The pills. */
  blob: string;
  text: string;
  muted: string;
  /** The selected tab's pill, and its shadow. */
  indicator: string;
  indicatorShadow?: string;
};

type Box = { x: number; width: number };

export function GooeySearchTabs<T extends string>({
  tabs,
  tab,
  onTabChange,
  open: expanded,
  onOpenChange,
  query,
  onQueryChange,
  placeholder,
  colors,
  label,
}: {
  tabs: { id: T; label: string }[];
  tab: T;
  /** Also when the open tab is tapped again. */
  onTabChange: (tab: T) => void;
  /** The search field stretched over the tabs. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  query: string;
  onQueryChange: (query: string) => void;
  placeholder: string;
  colors: GooeyColors;
  /** The tabs' group name, for screen readers. */
  label: string;
}) {
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const progress = useSharedValue(expanded ? 1 : 0);
  const input = useRef<TextInputInstance>(null);

  // The screen can close it too ("Ver beneficios" on a business).
  useEffect(() => {
    const to = expanded ? 1 : 0;
    progress.set(reduce ? to : withSpring(to, SPRING));
  }, [expanded, reduce, progress]);
  const expand = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onOpenChange(true);
    requestAnimationFrame(() => input.current?.focus());
  };
  const collapse = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onOpenChange(false);
    onQueryChange("");
    input.current?.blur();
  };

  // The selected tab's pill.
  const [boxes, setBoxes] = useState<Partial<Record<T, Box>>>({});
  const idxX = useSharedValue(0);
  const idxW = useSharedValue(0);
  const box = boxes[tab];
  useEffect(() => {
    if (!box) return;
    const first = idxW.get() === 0;
    idxX.set(first || reduce ? box.x : withSpring(box.x, INDICATOR_SPRING));
    idxW.set(first || reduce ? box.width : withSpring(box.width, INDICATOR_SPRING));
  }, [box, reduce, idxX, idxW]);

  const tabsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.45], [1, 0], Extrapolation.CLAMP),
  }));
  const indicatorStyle = useAnimatedStyle(() => ({ width: idxW.get(), transform: [{ translateX: idxX.get() }] }));
  const inputStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0.35, 0.9], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateX: interpolate(progress.get(), [0, 1], [-10, 0], Extrapolation.CLAMP) }],
  }));
  const closeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0.55, 1], [0, 1], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(progress.get(), [0.5, 1], [0.6, 1], Extrapolation.CLAMP) }],
  }));

  return (
    <View style={{ height: HEIGHT }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {/* Keyed by colour: after Cuenta → Apariencia the Skia canvas
          sometimes kept drawing the old theme's pill while the labels had
          already switched (TestFlight, December 17, 2026). */}
      <GooeyBlobs key={colors.blob} progress={progress} width={width} height={HEIGHT} gap={GAP} color={colors.blob} />

      <Pressable
        onPress={expanded ? () => input.current?.focus() : expand}
        accessibilityRole="button"
        accessibilityLabel="Buscar"
        accessibilityElementsHidden={expanded}
        importantForAccessibility={expanded ? "no-hide-descendants" : "auto"}
        hitSlop={4}
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: HEIGHT,
          height: HEIGHT,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Search size={19} color={colors.text} />
      </Pressable>

      <Animated.View
        accessibilityRole="tablist"
        accessibilityLabel={label}
        accessibilityElementsHidden={expanded}
        importantForAccessibility={expanded ? "no-hide-descendants" : "auto"}
        pointerEvents={expanded ? "none" : "auto"}
        style={[
          {
            position: "absolute",
            left: HEIGHT + GAP,
            right: 0,
            top: 0,
            height: HEIGHT,
            padding: 4,
            flexDirection: "row",
          },
          tabsStyle,
        ]}
      >
        <View style={{ flex: 1, flexDirection: "row" }}>
          {box && (
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: "absolute",
                  left: 0,
                  top: 0,
                  bottom: 0,
                  borderRadius: 999,
                  backgroundColor: colors.indicator,
                  boxShadow: colors.indicatorShadow,
                },
                indicatorStyle,
              ]}
            />
          )}
          {tabs.map((t) => {
            const selected = t.id === tab;
            return (
              <Pressable
                key={t.id}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => {
                  if (!selected) void Haptics.selectionAsync();
                  onTabChange(t.id);
                }}
                onLayout={(e) => {
                  const { x, width: w } = e.nativeEvent.layout;
                  setBoxes((b) => (b[t.id]?.x === x && b[t.id]?.width === w ? b : { ...b, [t.id]: { x, width: w } }));
                }}
                style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 }}
              >
                <Text
                  numberOfLines={1}
                  style={{ fontFamily: font.medium, fontSize: 14.4, color: selected ? colors.text : colors.muted }}
                >
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Animated.View>

      <Animated.View
        pointerEvents={expanded ? "auto" : "none"}
        accessibilityElementsHidden={!expanded}
        importantForAccessibility={expanded ? "auto" : "no-hide-descendants"}
        style={[
          { position: "absolute", left: HEIGHT - 4, right: HEIGHT + GAP + 14, top: 0, height: HEIGHT, justifyContent: "center" },
          inputStyle,
        ]}
      >
        <TextInput
          ref={input}
          value={query}
          onChangeText={onQueryChange}
          editable={expanded}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          accessibilityLabel={placeholder}
          maxLength={60}
          returnKeyType="search"
          autoCorrect={false}
          style={{ fontFamily: font.regular, fontSize: 16, color: colors.text, paddingVertical: 0, outlineWidth: 0 }}
        />
      </Animated.View>

      <Animated.View
        pointerEvents={expanded ? "auto" : "none"}
        accessibilityElementsHidden={!expanded}
        importantForAccessibility={expanded ? "auto" : "no-hide-descendants"}
        style={[{ position: "absolute", right: 0, top: 0, width: HEIGHT, height: HEIGHT }, closeStyle]}
      >
        <Pressable
          onPress={collapse}
          accessibilityRole="button"
          accessibilityLabel="Cerrar la búsqueda"
          hitSlop={4}
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          <X size={19} color={colors.text} />
        </Pressable>
      </Animated.View>
    </View>
  );
}
