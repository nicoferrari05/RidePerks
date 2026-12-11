// iOS uses React Native's Switch too, which is UISwitch (SystemSwitch.tsx):
// SwiftUI's Toggle in an Expo UI host kept drawing off-centre in its row
// (December 9 and 10, 2026). The file stays so "./NativeSwitch" resolves the
// same everywhere.
export { SystemSwitch as NativeSwitch, type NativeSwitchProps } from "./SystemSwitch";
