import { Alert, Linking } from "react-native";

/** Opens a map, a call or an email; says so when the phone has no app for
 * it (an iPhone without Mail, a tablet that can't call). */
export function openLink(url: string) {
  Linking.openURL(url).catch(() => {
    Alert.alert("No pudimos abrirlo", "Este teléfono no tiene una app para hacerlo.");
  });
}
