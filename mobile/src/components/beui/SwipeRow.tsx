import { useCallback, useEffect, useMemo, type ReactNode } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  type ExitAnimationsValues,
  FadeIn,
  interpolate,
  LinearTransition,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import * as Haptics from "expo-haptics";
import { Trash2 } from "lucide-react-native";
import { EASE_OUT, useReducedMotionPreference } from "./primitives";
import { font } from "@/theme/tokens";

// beUI Native's Swipeable List (MIT, notice in ./LICENSE), cut down to what
// Notificaciones needs: swipe a row left to show "Eliminar"; swipe far
// enough and it deletes on release (the action grows to fill, with a haptic
// as it arms); a removed row folds away while the others glide up. Tapping
// an open row closes it; tapping a closed one opens the notification.

const SETTLE = { stiffness: 420, damping: 38, mass: 0.9, reduceMotion: ReduceMotion.System };
const ACTION = 84;
const ARM_OVERSHOOT = 64;
const ARM_RATIO = 0.55;

function rubberBand(overflow: number, dimension: number) {
  "worklet";
  const sign = overflow < 0 ? -1 : 1;
  const d = Math.abs(overflow);
  return sign * ((d * dimension * 0.55) / (dimension + 0.55 * d));
}

export function SwipeRow({
  id,
  open,
  onOpenChange,
  onDelete,
  onPress,
  danger,
  surface,
  pressed: pressedColor,
  label,
  first,
  children,
}: {
  id: string;
  /** Whether this row rests open (one at a time, kept by the list). */
  open: boolean;
  onOpenChange: (id: string | null) => void;
  onDelete: () => void;
  onPress?: () => void;
  danger: string;
  surface: string;
  pressed: string;
  /** What VoiceOver reads for the row. */
  label: string;
  first: boolean;
  children: ReactNode;
}) {
  const reduce = useReducedMotionPreference();
  const x = useSharedValue(open ? -ACTION : 0);
  const start = useSharedValue(0);
  const width = useSharedValue(0);
  const arm = useSharedValue(0);
  const armed = useSharedValue(false);
  const pressed = useSharedValue(0);
  const commanded = useSharedValue(open ? -ACTION : 0);

  const settle = useCallback(
    (target: number, velocity = 0) => {
      "worklet";
      x.set(reduce ? target : withSpring(target, { ...SETTLE, velocity: velocity * 0.6 }));
    },
    [reduce, x],
  );

  // Another row opening closes this one.
  useEffect(() => {
    const target = open ? -ACTION : 0;
    if (commanded.get() === target) return;
    commanded.set(target);
    settle(target);
  }, [commanded, open, settle]);

  const commit = useCallback(
    (isOpen: boolean) => {
      commanded.set(isOpen ? -ACTION : 0);
      onOpenChange(isOpen ? id : null);
    },
    [commanded, id, onOpenChange],
  );
  const remove = useCallback(() => {
    commanded.set(0);
    onOpenChange(null);
    onDelete();
  }, [commanded, onDelete, onOpenChange]);
  const armedHaptic = useCallback(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), []);
  const press = useCallback(() => onPress?.(), [onPress]);

  const pan = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-10, 10])
    .onStart(() => {
      cancelAnimation(x);
      start.set(x.value);
    })
    .onUpdate((e) => {
      const raw = start.value + e.translationX;
      const w = width.value || 1;
      x.set(raw > 0 ? rubberBand(raw, w) : raw < -w ? -w + rubberBand(raw + w, w) : raw);
      const threshold = Math.max(ACTION + ARM_OVERSHOOT, w * ARM_RATIO);
      const now = -x.value > threshold;
      if (now !== armed.value) {
        armed.set(now);
        arm.set(reduce ? (now ? 1 : 0) : withSpring(now ? 1 : 0, { stiffness: 520, damping: 30, mass: 0.7 }));
        if (now) scheduleOnRN(armedHaptic);
      }
    })
    .onEnd((e) => {
      const w = width.value || 1;
      if (armed.value) {
        x.set(reduce ? -w : withTiming(-w, { duration: 220, easing: EASE_OUT }));
        scheduleOnRN(remove);
        return;
      }
      const isOpen = -x.value > ACTION * 0.4 || (e.velocityX < -600 && x.value < -14);
      const keep = open ? !(-x.value < ACTION * 0.6 || e.velocityX > 300) : isOpen;
      settle(keep ? -ACTION : 0, e.velocityX);
      scheduleOnRN(commit, keep);
    });

  const tap = Gesture.Tap()
    .onBegin(() => {
      if (!open) pressed.set(withTiming(1, { duration: 80 }));
    })
    .onFinalize(() => {
      pressed.set(withTiming(0, { duration: 200 }));
    })
    .onEnd(() => {
      if (open) {
        settle(0);
        scheduleOnRN(commit, false);
      } else scheduleOnRN(press);
    });

  const surfaceStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const highlight = useAnimatedStyle(() => ({ opacity: pressed.value }));
  const panel = useAnimatedStyle(() => {
    const revealed = Math.max(0, -x.value);
    return { left: width.value - revealed - Math.min(16, revealed), width: revealed + Math.min(16, revealed) };
  });
  const content = useAnimatedStyle(() => {
    const revealed = Math.max(0, -x.value);
    const shown = interpolate(revealed, [24, 64], [0, 1], "clamp");
    return { opacity: shown, transform: [{ scale: 0.7 + 0.3 * shown }] };
  });
  const align = useAnimatedStyle(() => ({ alignItems: arm.value > 0.5 ? ("flex-start" as const) : ("center" as const) }));

  const collapse = useMemo(() => {
    const margin = first ? 0 : 8;
    return (values: ExitAnimationsValues) => {
      "worklet";
      const timing = { duration: 260, easing: EASE_OUT };
      return {
        initialValues: { height: values.currentHeight, marginTop: margin, opacity: 1 },
        animations: { height: withTiming(0, timing), marginTop: withTiming(0, timing), opacity: withTiming(0, { duration: 180 }) },
      };
    };
  }, [first]);

  return (
    <Animated.View
      entering={reduce ? undefined : FadeIn.duration(220)}
      exiting={reduce ? undefined : collapse}
      layout={reduce ? undefined : LinearTransition.springify().stiffness(380).damping(36).mass(0.9)}
      onLayout={(e) => {
        width.set(e.nativeEvent.layout.width);
      }}
      style={[styles.item, { marginTop: first ? 0 : 8 }]}
    >
      <Animated.View style={[styles.panel, { backgroundColor: danger }, panel]} accessibilityElementsHidden={!open}>
        <Pressable accessibilityRole="button" accessibilityLabel="Eliminar" disabled={!open} onPress={remove} style={{ flex: 1 }}>
          <Animated.View style={[styles.panelInner, align]}>
            <Animated.View style={[styles.actionContent, content]}>
              <Trash2 size={20} color="#ffffff" />
              <Text numberOfLines={1} style={styles.actionText}>
                Eliminar
              </Text>
            </Animated.View>
          </Animated.View>
        </Pressable>
      </Animated.View>
      <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
        <Animated.View
          accessible
          accessibilityRole={onPress ? "button" : undefined}
          accessibilityLabel={label}
          accessibilityHint="Desliza a la izquierda para eliminar."
          accessibilityActions={[{ name: "delete", label: "Eliminar" }, ...(onPress ? [{ name: "activate" }] : [])]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === "delete") remove();
            if (e.nativeEvent.actionName === "activate") onPress?.();
          }}
          style={[styles.surface, { backgroundColor: surface }, surfaceStyle]}
        >
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.highlight, { backgroundColor: pressedColor }, highlight]} />
          {children}
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  item: { overflow: "hidden", borderRadius: 20 },
  surface: { borderRadius: 20, paddingHorizontal: 16, paddingVertical: 14 },
  highlight: { borderRadius: 20 },
  panel: { position: "absolute", top: 0, bottom: 0, overflow: "hidden" },
  panelInner: { flex: 1, justifyContent: "center", paddingHorizontal: 18 },
  actionContent: { alignItems: "center", gap: 4, minWidth: 48 },
  actionText: { fontFamily: font.semibold, fontSize: 11.5, color: "#ffffff" },
});
