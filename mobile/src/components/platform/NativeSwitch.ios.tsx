import { requireOptionalNativeModule } from "expo";
import {
  NativeSwitch as RNSwitch,
  type NativeSwitchProps,
} from "./NativeSwitch";

// iOS: SwiftUI's own Toggle. React Native's Switch reserves 51×31 points,
// but since iOS 26 the system switch is wider (63×28), so it drew off-center
// in a row. A host that matches its contents takes the real size. Loaded
// only when the app has the Expo UI module (a build or an Expo Go without it
// falls back to React Native's Switch instead of crashing).
const ui: typeof import("@expo/ui/swift-ui") | null =
  requireOptionalNativeModule("ExpoUI")
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only if the module exists
      require("@expo/ui/swift-ui")
    : null;
const mods: typeof import("@expo/ui/swift-ui/modifiers") | null = ui
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports -- same
    require("@expo/ui/swift-ui/modifiers")
  : null;

export function NativeSwitch(props: NativeSwitchProps) {
  if (!ui || !mods) return <RNSwitch {...props} />;
  const { Host, Toggle } = ui;
  return (
    <Host matchContents alignment="trailing">
      <Toggle
        isOn={props.value}
        label={props.label}
        onIsOnChange={props.onChange}
        modifiers={[
          mods.labelsHidden(),
          mods.tint(props.tint),
          mods.disabled(Boolean(props.disabled)),
        ]}
      />
    </Host>
  );
}
