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

// The system switch on every platform: UISwitch on iPhone (the real iOS
// switch, Liquid Glass on iOS 26), Material on Android. React Native 0.88
// measures UISwitch's own size (RCTSwitchSize), so the row centres it like
// any other box. The SwiftUI Toggle we used before sat in an Expo UI host
// that iOS laid out late and drew it off-centre, again and again; a custom
// drawn switch fixed that but wasn't the iOS one (the user wants the iOS
// one, December 10, 2026). Keep this one.
export function SystemSwitch({ value, onChange, disabled, label, tint }: NativeSwitchProps) {
  const { c } = useTheme();
  const ios = Platform.OS === "ios";
  return (
    <Switch
      value={value}
      onValueChange={onChange}
      disabled={disabled}
      // iOS keeps its own off track and thumb, so it looks exactly like Settings.
      trackColor={{ false: ios ? undefined : c.surface2, true: tint }}
      thumbColor={ios ? undefined : "#ffffff"}
      accessibilityLabel={label}
      // Expo web's Switch paints its own teal thumb when on unless told.
      {...(Platform.OS === "web" ? { activeThumbColor: "#ffffff" } : null)}
    />
  );
}
