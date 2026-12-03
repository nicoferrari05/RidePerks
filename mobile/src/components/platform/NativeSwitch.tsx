import { Switch } from "react-native";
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

// Android and Expo web: React Native's Switch. iOS uses NativeSwitch.ios.tsx.
export function NativeSwitch({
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
    />
  );
}
