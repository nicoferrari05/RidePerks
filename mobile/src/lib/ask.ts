import { Alert, Linking, Platform } from "react-native";

/** "¿Seguro?" before something that can't be taken back with one tap. */
export function confirm(title: string, message: string | undefined, action: string, onYes: () => void) {
  // The Expo web preview has no native alerts.
  if (Platform.OS === "web") {
    if (window.confirm(message ? title + "\n\n" + message : title)) onYes();
    return;
  }
  Alert.alert(title, message, [
    { text: "Cancelar", style: "cancel" },
    { text: action, style: "destructive", onPress: onYes },
  ], { cancelable: true });
}

/** The phone's own settings page for this app: the only way back after a "no". */
export function openPhoneSettings() {
  void Linking.openSettings().catch(() => {});
}
