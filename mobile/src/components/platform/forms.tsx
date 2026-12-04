import { useEffect, useState, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View, type TextInputProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, ChevronDown, Eye, EyeOff } from "lucide-react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { GestureDetector, GestureHandlerRootView, usePanGesture } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";
import * as Haptics from "expo-haptics";
import { CHECK_IN, CHECK_OUT, CSS_EASE_OUT, EASE_OUT, EASE_SHEET, SWAP_IN } from "@/components/motion";
import { IOS_PASSWORD_RULES, PasswordStrength } from "@/components/PasswordStrength";
import { PressScale } from "@/components/PressScale";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Platform form controls (.rp-field, .rp-password, .rp-check in
// app/platform.css): 52px fields on the soft gray surface (white inside a
// gray card), a dark outline while typing, labels above.

function Label({ children, id }: { children: string; id?: string }) {
  const { c } = useTheme();
  return (
    <Text nativeID={id} style={{ fontFamily: font.medium, fontSize: 14.1, color: c.text }}>
      {children}
    </Text>
  );
}

export function Hint({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return (
    <Text style={{ fontFamily: font.regular, fontSize: 13.4, lineHeight: 20, color: c.muted }}>{children}</Text>
  );
}

function useFieldStyle(onCard: boolean, focused: boolean, multiline = false) {
  const { c } = useTheme();
  return {
    minHeight: multiline ? 120 : 52,
    paddingHorizontal: 16,
    paddingVertical: multiline ? 14 : 0,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: focused ? c.text : "transparent",
    backgroundColor: focused || onCard ? c.raised : c.surface,
    fontFamily: font.regular,
    fontSize: 16,
    color: c.text,
    textAlignVertical: multiline ? ("top" as const) : ("center" as const),
  };
}

export function Field({
  label,
  hint,
  onCard = false,
  multiline = false,
  ...input
}: TextInputProps & { label: string; hint?: string; onCard?: boolean }) {
  const { c } = useTheme();
  const [focused, setFocused] = useState(false);
  const style = useFieldStyle(onCard, focused, multiline);
  return (
    <View style={{ gap: 8 }}>
      <Label>{label}</Label>
      <TextInput
        {...input}
        multiline={multiline}
        accessibilityLabel={label}
        placeholderTextColor={c.faint}
        onFocus={(e) => {
          setFocused(true);
          input.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          input.onBlur?.(e);
        }}
        style={style}
      />
      {hint ? <Hint>{hint}</Hint> : null}
    </View>
  );
}

export function PasswordField({
  label,
  value,
  onChangeText,
  newPassword = false,
  strength = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  newPassword?: boolean;
  /** The strength meter and checklist (a new password's first field). */
  strength?: boolean;
}) {
  const { c } = useTheme();
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const style = useFieldStyle(false, focused);
  return (
    <View style={{ gap: 8 }}>
      <Label>{label}</Label>
      <View>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={newPassword ? "new-password" : "current-password"}
          textContentType={newPassword ? "newPassword" : "password"}
          passwordRules={newPassword ? IOS_PASSWORD_RULES : undefined}
          maxLength={128}
          accessibilityLabel={label}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[style, { paddingRight: 54 }]}
        />
        <Pressable
          onPress={() => setVisible((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          style={({ pressed }) => ({
            position: "absolute",
            top: 4,
            right: 4,
            width: 44,
            height: 44,
            alignItems: "center",
            justifyContent: "center",
            opacity: pressed ? 0.5 : 1,
          })}
        >
          <Animated.View key={visible ? "off" : "on"} entering={SWAP_IN}>
            {visible ? <EyeOff size={20} color={c.muted} /> : <Eye size={20} color={c.muted} />}
          </Animated.View>
        </Pressable>
      </View>
      {strength && <PasswordStrength value={value} followTheme />}
    </View>
  );
}

/** A `<select>`: looks like a field, opens the options in a sheet from below. */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  placeholder = "Selecciona una opción",
}: {
  label: string;
  value: T | "";
  options: { id: T; label: string }[];
  onChange: (value: T) => void;
  placeholder?: string;
}) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.id === value);
  return (
    <View style={{ gap: 8 }}>
      <Label>{label}</Label>
      <PressScale
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={label + ": " + (current?.label || placeholder)}
        style={{
          minHeight: 52,
          paddingHorizontal: 16,
          borderRadius: 16,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: c.surface,
        }}
      >
        <Text style={{ fontFamily: font.regular, fontSize: 16, color: current ? c.text : c.faint }}>
          {current?.label || placeholder}
        </Text>
        <ChevronDown size={18} color={c.muted} />
      </PressScale>
      <Sheet open={open} onClose={() => setOpen(false)} label={label}>
        <ScrollView style={{ maxHeight: 360 }}>
          {options.map((option) => {
            const selected = option.id === value;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => {
                  if (!selected) void Haptics.selectionAsync();
                  onChange(option.id);
                  setOpen(false);
                }}
                style={({ pressed }) => ({
                  minHeight: 56,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  borderBottomWidth: 1,
                  borderBottomColor: c.line,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Text style={{ fontFamily: selected ? font.semibold : font.regular, fontSize: 16, color: c.text }}>
                  {option.label}
                </Text>
                {selected && <Check size={20} color={c.greenText} />}
              </Pressable>
            );
          })}
        </ScrollView>
      </Sheet>
    </View>
  );
}

// Where a flick would carry the sheet if it kept slowing down (Apple's
// projection, not v²/2a), and the give past an edge instead of a wall.
function project(velocity: number) {
  "worklet";
  return ((velocity / 1000) * 0.998) / (1 - 0.998);
}
function rubberband(overshoot: number, dimension: number) {
  "worklet";
  return (overshoot * dimension * 0.55) / (dimension + 0.55 * Math.abs(overshoot));
}

/**
 * A sheet from below. The dimmed backdrop fades while the sheet rises on
 * the iOS sheet curve (300ms), and it leaves the way it came, a little
 * quicker. The grabber is real: drag the top of the sheet down and let go,
 * and a flick is enough to close it (momentum, not distance); otherwise it
 * springs home carrying the finger's speed. With reduced motion it fades.
 */
function Sheet({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const progress = useSharedValue(0);
  const drag = useSharedValue(0);
  const height = useSharedValue(600);
  // Stays mounted while it slides away; follows `open` during render.
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (!mounted) return;
    if (open) {
      drag.set(0);
      progress.set(withTiming(1, { duration: 300, easing: EASE_SHEET }));
    } else {
      progress.set(
        withTiming(0, { duration: 240, easing: EASE_OUT }, (finished) => {
          if (finished) scheduleOnRN(setMounted, false);
        }),
      );
    }
  }, [open, mounted, progress, drag]);

  const pan = usePanGesture({
    activeOffsetY: [-10, 10],
    onActivate: () => {
      cancelAnimation(drag);
    },
    onUpdate: (e) => {
      const y = e.translationY;
      drag.set(y >= 0 ? y : rubberband(y, height.get()));
    },
    onDeactivate: (e) => {
      if (drag.get() + project(e.velocityY) > height.get() * 0.4) scheduleOnRN(onClose);
      else drag.set(withSpring(0, { duration: 300, dampingRatio: 0.8, velocity: e.velocityY }));
    },
  });

  const backdrop = useAnimatedStyle(() => ({
    opacity: progress.get() * (1 - Math.min(Math.max(drag.get(), 0) / height.get(), 1)),
  }));
  const sheet = useAnimatedStyle(() =>
    reduce
      ? { opacity: progress.get() }
      : { transform: [{ translateY: (1 - progress.get()) * height.get() + drag.get() }] },
  );

  return (
    <Modal visible={mounted} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1, justifyContent: "flex-end" }}>
        <Animated.View style={[{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }, backdrop]}>
          <Pressable
            accessibilityLabel="Cerrar"
            onPress={onClose}
            style={{ flex: 1, backgroundColor: "rgba(11, 18, 32, 0.4)" }}
          />
        </Animated.View>
        <Animated.View
          onLayout={(e) => height.set(e.nativeEvent.layout.height)}
          style={[
            {
              paddingHorizontal: 20,
              paddingBottom: 20 + insets.bottom,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              backgroundColor: c.bg,
            },
            sheet,
          ]}
        >
          <GestureDetector gesture={pan}>
            <View style={{ paddingTop: 12, paddingBottom: 8 }}>
              <View
                style={{
                  alignSelf: "center",
                  width: 40,
                  height: 5,
                  borderRadius: 999,
                  backgroundColor: c.surface2,
                  marginBottom: 12,
                }}
              />
              <Text style={{ fontFamily: font.semibold, fontSize: 17, color: c.text }}>{label}</Text>
            </View>
          </GestureDetector>
          {children}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

/** `.rp-check`: a checkbox with its sentence. */
export function Checkbox({
  checked,
  onChange,
  children,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        // A light tick when it flips, on the same frame as the change.
        void Haptics.selectionAsync();
        onChange(!checked);
      }}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, opacity: disabled ? 0.5 : 1 }}
    >
      <Animated.View
        style={{
          width: 20,
          height: 20,
          marginTop: 2,
          borderRadius: 5,
          borderWidth: 1.5,
          borderColor: checked ? c.accent : c.muted,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: checked ? c.accent : "transparent",
          transitionProperty: ["backgroundColor", "borderColor"],
          transitionDuration: 150,
          transitionTimingFunction: CSS_EASE_OUT,
        }}
      >
        {checked && (
          <Animated.View entering={CHECK_IN} exiting={CHECK_OUT}>
            <Check size={14} strokeWidth={3} color={c.accentFg} />
          </Animated.View>
        )}
      </Animated.View>
      <Text style={{ flex: 1, fontFamily: font.regular, fontSize: 14.7, lineHeight: 22.8, color: c.text }}>
        {children}
      </Text>
    </Pressable>
  );
}
