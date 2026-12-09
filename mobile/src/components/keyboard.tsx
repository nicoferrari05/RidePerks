import { Platform } from "react-native";
import { KeyboardToolbar } from "react-native-keyboard-controller";

// On iPhone a bar rides on the keyboard with ‹ › to move between fields and
// "Listo" to close it (December 9, 2026: the number pads and multi-line
// fields had no way to put the keyboard away). Android has its own back
// gesture and keyboard button, so it shows none.

/** Room the bar takes above the keyboard (screens that lift by hand add it). */
export const KEYBOARD_ROOM = Platform.OS === "ios" ? 44 : 0;

export function KeyboardBar() {
  if (Platform.OS !== "ios") return null;
  return (
    <KeyboardToolbar>
      <KeyboardToolbar.Prev />
      <KeyboardToolbar.Next />
      <KeyboardToolbar.Done text="Listo" />
    </KeyboardToolbar>
  );
}
