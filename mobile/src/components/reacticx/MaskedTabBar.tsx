import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { font } from "@/theme/tokens";

// Reacticx "Masked Tab Bar" (MIT, (c) 2026 rit3zh, github.com/rit3zh/glow-ui;
// notice in ./LICENSE), adapted: the labels are drawn twice, once in the
// track's colour and once inside the moving pill (clipped to it), so a label
// changes colour exactly where the pill's edge crosses it. The pill can be
// grabbed and dragged; it springs to the nearest option on release. Taps go
// through Pressable (no gesture-handler root needed, and screen readers get
// real tabs); the drag through the responder events, which only take over
// once the finger moves sideways from the pill, so vertical scrolling works.

const PILL_SPRING = { damping: 30, stiffness: 150, mass: 0.5 };
const PRESS_SPRING = { damping: 20, stiffness: 150, mass: 1 };
const PRESS_GROW = 3;

export type MaskedTabPalette = {
  track: string;
  pill: string;
  inactive: string;
  active: string;
  /** Optional shadow under the pill (light surfaces). */
  pillShadow?: string;
};

type Box = { x: number; width: number };

export function MaskedTabBar<T extends string>({
  options,
  value,
  onChange,
  palette,
  label,
  height = 48,
  padding = 4,
  fontSize = 14.4,
  fit = false,
  triggerPadding = 12,
  style,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  palette: MaskedTabPalette;
  /** Read by screen readers for the whole group. */
  label: string;
  height?: number;
  padding?: number;
  fontSize?: number;
  /** As wide as its labels instead of the full row. */
  fit?: boolean;
  triggerPadding?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotion();
  const [boxes, setBoxes] = useState<Partial<Record<T, Box>>>({});
  const [listWidth, setListWidth] = useState(0);
  const pillX = useSharedValue(0);
  const pillWidth = useSharedValue(0);
  const press = useSharedValue(0);
  const placed = useRef(false);
  const dragging = useRef(false);

  const box = boxes[value];
  useEffect(() => {
    if (!box || dragging.current) return;
    if (!placed.current || reduce) {
      placed.current = true;
      pillX.set(box.x);
      pillWidth.set(box.width);
      return;
    }
    pillX.set(withSpring(box.x, PILL_SPRING));
    pillWidth.set(withSpring(box.width, PILL_SPRING));
  }, [box, reduce, pillX, pillWidth]);

  const select = (id: T) => {
    if (id === value) return;
    void Haptics.selectionAsync();
    onChange(id);
  };

  const nearest = (center: number): T | null => {
    let best: T | null = null;
    let distance = Number.MAX_VALUE;
    for (const id of Object.keys(boxes) as T[]) {
      const b = boxes[id]!;
      const d = Math.abs(b.x + b.width / 2 - center);
      if (d < distance) {
        distance = d;
        best = id;
      }
    }
    return best;
  };

  // Where the touch began (page and list coordinates) and where the pill was.
  const touch = useRef({ pageX: 0, pageY: 0, x: 0, pill: 0 });

  function finish() {
    dragging.current = false;
    press.set(withSpring(0, PRESS_SPRING));
    const id = nearest(pillX.get() + pillWidth.get() / 2);
    const b = id ? boxes[id] : undefined;
    if (!id || !b) return;
    pillX.set(withSpring(b.x, PILL_SPRING));
    pillWidth.set(withSpring(b.width, PILL_SPRING));
    select(id);
  }

  // The drag uses the plain responder events: it only takes over once the
  // finger has moved sideways, from the pill.
  const drag = {
    // Only notes where the press began (touch or mouse); never takes it.
    onStartShouldSetResponderCapture: (e: GestureResponderEvent) => {
      touch.current = {
        pageX: e.nativeEvent.pageX,
        pageY: e.nativeEvent.pageY,
        x: e.nativeEvent.locationX,
        pill: pillX.get(),
      };
      return false;
    },
    onMoveShouldSetResponderCapture: (e: GestureResponderEvent) => {
      const dx = e.nativeEvent.pageX - touch.current.pageX;
      const dy = e.nativeEvent.pageY - touch.current.pageY;
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy) * 1.2) return false;
      const current = boxes[value];
      const x = touch.current.x;
      return Boolean(current && x >= current.x - 8 && x <= current.x + current.width + 8);
    },
    onResponderGrant: () => {
      dragging.current = true;
      press.set(withSpring(1, PRESS_SPRING));
    },
    onResponderMove: (e: GestureResponderEvent) => {
      const dx = e.nativeEvent.pageX - touch.current.pageX;
      const max = Math.max(listWidth - pillWidth.get(), 0);
      pillX.set(Math.min(Math.max(touch.current.pill + dx, 0), max));
      const over = nearest(pillX.get() + pillWidth.get() / 2);
      const overBox = over ? boxes[over] : undefined;
      if (overBox) pillWidth.set(withSpring(overBox.width, PILL_SPRING));
    },
    onResponderRelease: finish,
    onResponderTerminate: finish,
    onResponderTerminationRequest: () => false,
  };

  const clip = useAnimatedStyle(() => {
    const grow = press.get() * PRESS_GROW;
    return { width: pillWidth.get() + grow * 2, transform: [{ translateX: pillX.get() - grow }] };
  });
  const inner = useAnimatedStyle(() => {
    const grow = press.get() * PRESS_GROW;
    return { transform: [{ translateX: -(pillX.get() - grow) }] };
  });

  const radius = height / 2;
  const measured = box !== undefined;

  const row = (layer: "base" | "active") =>
    options.map((option) => {
      const selected = option.id === value;
      const text = (
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={{
            fontFamily: font.medium,
            fontSize,
            color: layer === "active" ? palette.active : palette.inactive,
            userSelect: "none",
          }}
        >
          {option.label}
        </Text>
      );
      const triggerStyle: ViewStyle = {
        flexGrow: fit ? 0 : 1,
        // Full-width bars split evenly, like iOS's segmented control: the
        // labels' own widths had left "Mes pasado" squeezed at the end.
        flexBasis: fit ? "auto" : 0,
        // As wide as its label when it fits its labels ("Auto" was cut to
        // "Au…" beside Apariencia); shares the row otherwise.
        flexShrink: fit ? 0 : 1,
        minWidth: 0,
        height: "100%",
        paddingHorizontal: triggerPadding,
        alignItems: "center",
        justifyContent: "center",
      };
      if (layer === "active") {
        return (
          <View key={option.id} style={triggerStyle}>
            {text}
          </View>
        );
      }
      return (
        <Pressable
          key={option.id}
          accessibilityRole="tab"
          accessibilityState={{ selected }}
          accessibilityLabel={option.label}
          onPress={() => select(option.id)}
          onLayout={(e) => {
            const { x, width } = e.nativeEvent.layout;
            setBoxes((b) =>
              b[option.id]?.x === x && b[option.id]?.width === width ? b : { ...b, [option.id]: { x, width } },
            );
          }}
          style={[
            triggerStyle,
            // Until the pill is measured the selected option paints its own,
            // so the first frame is never empty.
            !measured && selected && { backgroundColor: palette.pill, borderRadius: radius - padding },
          ]}
        >
          {!measured && selected ? (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={{ fontFamily: font.medium, fontSize, color: palette.active }}
            >
              {option.label}
            </Text>
          ) : (
            text
          )}
        </Pressable>
      );
    });

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      style={[
        {
          height,
          padding,
          borderRadius: radius,
          backgroundColor: palette.track,
          alignSelf: fit ? "flex-start" : "stretch",
          flexShrink: fit ? 0 : 1,
          overflow: "hidden",
        },
        style,
      ]}
    >
      <View
        {...drag}
        onLayout={(e) => setListWidth(e.nativeEvent.layout.width)}
        style={{ flex: fit ? undefined : 1, flexDirection: "row", height: "100%" }}
      >
        {row("base")}
        {measured && (
          // The pill's paint and shadow, apart from the clip below: iOS
          // cuts a shadow off a view that clips its children.
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                borderRadius: radius - padding,
                backgroundColor: palette.pill,
                boxShadow: palette.pillShadow,
              },
              clip,
            ]}
          />
        )}
        {measured && (
          <Animated.View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              {
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                overflow: "hidden",
                borderRadius: radius - padding,
              },
              clip,
            ]}
          >
            <Animated.View style={[{ flexDirection: "row", height: "100%", width: listWidth }, inner]}>
              {row("active")}
            </Animated.View>
          </Animated.View>
        )}
      </View>
    </View>
  );
}
