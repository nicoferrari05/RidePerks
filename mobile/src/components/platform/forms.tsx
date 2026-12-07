import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, TextInput, View, type TextInputProps } from "react-native";
import { Check, ChevronDown, Eye, EyeOff } from "lucide-react-native";
import Animated from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { CHECK_IN, CHECK_OUT, CSS_EASE_OUT, SWAP_IN } from "@/components/motion";
import { Tray } from "@/components/reacticx/Tray";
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

// Where a field sits decides its well: on the page it is a grey fill; on a
// card (white) it turns white when focused; in a tray, whose sheet is
// already the raised colour, it is a recessed grey well with a hairline, so
// it reads as "type here" even before it is touched.
function useFieldStyle(onCard: boolean, focused: boolean, multiline = false, onTray = false) {
  const { c } = useTheme();
  return {
    minHeight: multiline ? 120 : 52,
    paddingHorizontal: 16,
    paddingVertical: multiline ? 14 : 0,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: focused ? c.text : onTray ? c.lineStrong : "transparent",
    backgroundColor: onTray ? c.surface : focused || onCard ? c.raised : c.surface,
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
  onTray = false,
  multiline = false,
  ...input
}: TextInputProps & { label: string; hint?: string; onCard?: boolean; onTray?: boolean }) {
  const { c } = useTheme();
  const [focused, setFocused] = useState(false);
  const style = useFieldStyle(onCard, focused, multiline, onTray);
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
      <Tray open={open} onOpenChange={setOpen} label={label}>
        <Tray.View id="default">
          <Tray.Header title={label} />
          <Tray.Body style={{ gap: 0, paddingBottom: 10 }}>
            <ScrollView style={{ maxHeight: 380 }} bounces={false}>
              {options.map((option, i) => {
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
                      borderTopWidth: i ? 1 : 0,
                      borderTopColor: c.line,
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
          </Tray.Body>
        </Tray.View>
      </Tray>
    </View>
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
