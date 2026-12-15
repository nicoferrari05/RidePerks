import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, type TextInputInstance, type TextInputProps } from "react-native";
import Animated, {
  FadeInDown,
  FadeOut,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { font } from "@/theme/tokens";

// Reacticx "OTP Input" (MIT, (c) 2026 rit3zh, github.com/rit3zh/glow-ui;
// notice in ./LICENSE): one box per character, each letter dropping in on a
// spring, the box in focus swelling a touch, a shake on a wrong code.
// Rebuilt around one hidden field instead of one field per box, so paste,
// the keyboard's suggestions, backspace and Android all behave; the look and
// motion are Reacticx's, in RidePerks' colours. Used by the Comercios
// scanner for the driver's six-character code when the camera can't read.

export type OtpColors = {
  cell: string;
  cellFocused: string;
  border: string;
  borderFocused: string;
  text: string;
  error: string;
  errorBg: string;
};

const LETTER_IN = FadeInDown.springify().damping(14).stiffness(170).mass(0.5);

export function OtpInput({
  length = 6,
  value,
  onChange,
  onComplete,
  error = false,
  colors,
  label,
  filter = (v) => v,
  disabled = false,
  inputProps,
}: {
  length?: number;
  value: string;
  onChange: (value: string) => void;
  /** Called once all the boxes are filled. */
  onComplete?: (value: string) => void;
  /** Shakes and turns the boxes red. */
  error?: boolean;
  colors: OtpColors;
  /** What a screen reader calls the field. */
  label: string;
  /** Cleans what was typed or pasted (uppercase, allowed characters…). */
  filter?: (value: string) => string;
  disabled?: boolean;
  inputProps?: TextInputProps;
}) {
  const input = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);
  const shake = useSharedValue(0);
  const reduce = useReducedMotion();

  // After a wrong code (the parent clears the boxes), the keyboard comes
  // back for another try.
  useEffect(() => {
    if (!error) return;
    const id = setTimeout(() => input.current?.focus(), 950);
    return () => clearTimeout(id);
  }, [error]);

  useEffect(() => {
    if (!error || reduce) return;
    shake.value = withSequence(
      withTiming(-6, { duration: 50 }),
      withTiming(6, { duration: 50 }),
      withTiming(-4, { duration: 50 }),
      withTiming(4, { duration: 50 }),
      withTiming(-2, { duration: 50 }),
      withTiming(0, { duration: 50 }),
    );
  }, [error, reduce, shake]);

  const row = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const active = focused ? Math.min(value.length, length - 1) : -1;

  return (
    <Pressable
      onPress={() => input.current?.focus()}
      disabled={disabled}
      // Not an accessibility element itself: on iOS a Pressable is one by
      // default and would swallow the field below, leaving VoiceOver an
      // unnamed box. The hidden TextInput carries the label and value.
      accessible={false}
      accessibilityRole="none"
      importantForAccessibility="no"
    >
      <Animated.View style={[styles.row, row]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {Array.from({ length }, (_, i) => (
          <Cell key={i} char={value[i] ?? ""} active={i === active} error={error} colors={colors} />
        ))}
      </Animated.View>
      <TextInput
        ref={input}
        value={value}
        onChangeText={(v) => {
          const clean = filter(v).slice(0, length);
          onChange(clean);
          if (clean.length === length && clean !== value) onComplete?.(clean);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        editable={!disabled}
        maxLength={length}
        caretHidden
        contextMenuHidden={false}
        accessibilityLabel={label}
        accessibilityValue={{ text: value ? value.split("").join(" ") : "vacío" }}
        style={styles.hidden}
        {...inputProps}
      />
    </Pressable>
  );
}

function Cell({ char, active, error, colors }: { char: string; active: boolean; error: boolean; colors: OtpColors }) {
  const focus = useSharedValue(active ? 1 : 0);
  const bad = useSharedValue(error ? 1 : 0);
  const scale = useSharedValue(1);

  useEffect(() => {
    focus.value = withTiming(active ? 1 : 0, { duration: 180 });
    if (active) scale.value = withSequence(withSpring(1.06, { damping: 30, stiffness: 320 }), withSpring(1, { damping: 30, stiffness: 320 }));
  }, [active, focus, scale]);
  useEffect(() => {
    bad.value = withTiming(error ? 1 : 0, { duration: 180 });
  }, [error, bad]);

  const box = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(bad.value, [0, 1], [interpolateColor(focus.value, [0, 1], [colors.cell, colors.cellFocused]), colors.errorBg]),
    borderColor: interpolateColor(bad.value, [0, 1], [interpolateColor(focus.value, [0, 1], [colors.border, colors.borderFocused]), colors.error]),
    borderWidth: 1.5 + focus.value * 0.5,
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[styles.cell, box]}>
      {char ? (
        <Animated.View key={char} entering={LETTER_IN} exiting={FadeOut.duration(90)}>
          <Text style={[styles.char, { color: error ? colors.error : colors.text }]}>{char}</Text>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  cell: {
    flex: 1,
    maxWidth: 58,
    height: 58,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  char: { fontFamily: font.semibold, fontSize: 22, letterSpacing: 0.4 },
  // Kept on screen (fully transparent) so it can take focus and paste.
  hidden: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0, opacity: 0, color: "transparent" },
});
