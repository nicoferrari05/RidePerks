import { requireOptionalNativeModule } from "expo";
import { SystemSwitch, type NativeSwitchProps } from "./SystemSwitch";
import { liquidGlass } from "./Glass";

// iOS: SwiftUI's own Toggle. React Native's Switch reserves 51×31 points,
// but since iOS 26 the system switch is wider (63×28), so it drew off-center
// in a row. The host gets the switch's real size up front (63×28 on iOS
// 26+, 51×31 before): a host sized by measuring its contents started at no
// size and drew the switch high and to the right until the next layout,
// seconds later (seen on the iPhone, December 9, 2026). Loaded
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

/** The system switch's size: wider and flatter since iOS 26's Liquid Glass. */
const SIZE = liquidGlass ? { width: 63, height: 28 } : { width: 51, height: 31 };

export function NativeSwitch(props: NativeSwitchProps) {
  if (!ui || !mods) return <SystemSwitch {...props} />;
  const { Host, Toggle } = ui;
  return (
    <Host alignment="center" style={SIZE}>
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
