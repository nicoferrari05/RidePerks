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
// one, December 10, 2026). Keep this one. React Native's own measuring
// wasn't enough on iOS 26: see IOS_SWITCH_SIZE.
// iOS 26 made UISwitch 63 x 28 (it was 51 x 31), and React Native still
// gave it a taller box: UIKit draws the switch at the top of that box, so
// it sat about 6 points above its label (measured on the user's TestFlight
// screenshot, December 17, 2026). Giving the box the switch's real size
// lets the row centre it.
const IOS_SWITCH_SIZE =
  Platform.OS === "ios"
    ? parseInt(String(Platform.Version), 10) >= 26
      ? { width: 63, height: 28 }
      : { width: 51, height: 31 }
    : null;

export function SystemSwitch({ value, onChange, disabled, label, tint }: NativeSwitchProps) {
  const { c } = useTheme();
  const ios = Platform.OS === "ios";
  return (
    <Switch
      style={IOS_SWITCH_SIZE ?? undefined}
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
