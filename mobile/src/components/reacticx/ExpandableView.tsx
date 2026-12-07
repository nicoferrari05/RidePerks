// Expandable view: a pill that grows into a card in place (and back), its
// label sliding down and out while the content fades up into the card.
//
// Adapted from Reacticx's "Expandable View"
// (https://reacticx.com/components/expandable-view), MIT License,
// Copyright (c) 2026 rit3zh; see ./LICENSE. Changes: props instead of
// compound slots; the expanded width follows the screen; the content
// mounts on the first open (a map costs nothing until it is wanted); the
// platform's colours, with an optional pill colour (and its soft glow) that
// blends into the card as it opens; lucide icons; a light haptic on open; reduced motion
// fades instead of springing. Shared values use .get()/.set().

import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type WithSpringConfig,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { X } from "lucide-react-native";
import { useTheme } from "@/theme/theme";

// Reacticx's springs: a quick, firm press and a soft, slightly bouncy grow.
const PRESS_SPRING: WithSpringConfig = { damping: 12, stiffness: 250, mass: 0.5 };
const EXPAND_SPRING: WithSpringConfig = { damping: 13, stiffness: 120, mass: 0.5 };
const FADE = { duration: 220, easing: Easing.bezier(0.23, 1, 0.32, 1) };

export function ExpandableView({
  collapsed,
  children,
  collapsedWidth = 176,
  collapsedHeight = 50,
  expandedHeight = 320,
  expandedRadius = 26,
  closeLabel = "Cerrar",
  collapsedColor,
  collapsedGlow,
  onExpandedChange,
  style,
}: {
  /** The pill's content (icon + label). */
  collapsed: ReactNode;
  /** The card's content; mounted the first time it opens. */
  children: ReactNode;
  collapsedWidth?: number;
  collapsedHeight?: number;
  expandedHeight?: number;
  expandedRadius?: number;
  closeLabel?: string;
  /** The pill's fill (a call to action); the card stays the surface colour. */
  collapsedColor?: string;
  /** A soft shadow under the pill, gone once it opens (CSS box-shadow). */
  collapsedGlow?: string;
  onExpandedChange?: (expanded: boolean) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const progress = useSharedValue(0);
  const scale = useSharedValue(1);
  const [expanded, setExpanded] = useState(false);
  const [visited, setVisited] = useState(false);
  const [width, setWidth] = useState(0);

  const to = (value: number) => (reduce ? withTiming(value, FADE) : withSpring(value, EXPAND_SPRING));
  const expand = () => {
    setVisited(true);
    setExpanded(true);
    onExpandedChange?.(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    scale.set(withSpring(1, PRESS_SPRING));
    progress.set(to(1));
  };
  const collapse = () => {
    setExpanded(false);
    onExpandedChange?.(false);
    progress.set(to(0));
  };

  const full = Math.max(width, collapsedWidth);
  const pillColor = collapsedColor ?? c.surface;
  const box = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.get(), [0, 0.6], [pillColor, c.surface]),
    width: interpolate(progress.get(), [0, 1], [collapsedWidth, full]),
    height: interpolate(progress.get(), [0, 1], [collapsedHeight, expandedHeight]),
    borderRadius: interpolate(progress.get(), [0, 1], [collapsedHeight / 2, expandedRadius]),
    transform: [{ scale: scale.get() }],
  }));
  const pill = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.5], [1, 0], "clamp"),
    transform: reduce ? [] : [{ translateY: interpolate(progress.get(), [0, 1], [0, 60]) }],
  }));
  // The glow sits behind the pill (the box clips its own shadow) and fades
  // out as the pill grows, so the open card is flat like the others.
  const glow = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.3], [1, 0], "clamp"),
    transform: [{ scale: scale.get() }],
  }));
  const card = useAnimatedStyle(() => ({ opacity: interpolate(progress.get(), [0.15, 1], [0, 1], "clamp") }));
  const closeButton = useAnimatedStyle(() => ({ opacity: interpolate(progress.get(), [0.6, 1], [0, 1], "clamp") }));

  return (
    <View
      style={[{ alignItems: "center" }, style]}
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
    >
      {collapsedGlow ? (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              top: 0,
              width: collapsedWidth,
              height: collapsedHeight,
              borderRadius: collapsedHeight / 2,
              backgroundColor: pillColor,
              boxShadow: collapsedGlow,
            },
            glow,
          ]}
        />
      ) : null}
      <Animated.View style={[{ overflow: "hidden" }, box]}>
        <Animated.View
          style={[{ width: full, height: expandedHeight }, card]}
          pointerEvents={expanded ? "auto" : "none"}
          accessibilityElementsHidden={!expanded}
          importantForAccessibility={expanded ? "auto" : "no-hide-descendants"}
        >
          {visited ? children : null}
          <Animated.View style={[styles.closeWrap, closeButton]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              hitSlop={8}
              onPress={collapse}
              style={[styles.close, { backgroundColor: c.raised, boxShadow: c.shadow }]}
            >
              <X size={18} color={c.text} strokeWidth={2.4} />
            </Pressable>
          </Animated.View>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, pill]} pointerEvents={expanded ? "none" : "auto"}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            onPress={expand}
            onPressIn={() => {
              if (!expanded && !reduce) scale.set(withSpring(1.06, PRESS_SPRING));
            }}
            onPressOut={() => scale.set(withSpring(1, PRESS_SPRING))}
            style={styles.pill}
          >
            {collapsed}
          </Pressable>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flex: 1, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center" },
  closeWrap: { position: "absolute", top: 0, right: 0, padding: 12 },
  close: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
});
