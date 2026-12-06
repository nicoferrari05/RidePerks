import { Platform, Switch } from "react-native";
import { useTheme } from "@/theme/theme";

export type NativeSwitchProps = {
  value: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  /** Read by screen readers (the switch shows no label of its own). */
  label: string;
  /** The track color when on. */
  tint: string;
};

// React Native's own Switch: what Android and Expo web show, and what iOS
// falls back to without the Expo UI module (NativeSwitch.ios.tsx). It lives
// in its own file because on iOS "./NativeSwitch" resolves to the .ios file.
export function SystemSwitch({
  value,
  onChange,
  disabled,
  label,
  tint,
}: NativeSwitchProps) {
  const { c } = useTheme();
  return (
    <Switch
      value={value}
      onValueChange={onChange}
      disabled={disabled}
      trackColor={{ false: c.surface2, true: tint }}
      thumbColor="#ffffff"
      accessibilityLabel={label}
      // Expo web's Switch paints its own teal thumb when on unless told.
      {...(Platform.OS === "web" ? { activeThumbColor: "#ffffff" } : null)}
    />
  );
}
