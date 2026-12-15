import { router } from "expo-router";
import { StatusScreen } from "@/components/StatusScreen";

// A screen that doesn't exist: an old notification or a link from a newer
// version of the app. Expo Router's own page for this is in English.
export default function NotFound() {
  return (
    <StatusScreen
      title="No encontramos esta pantalla."
      text="Puede que ya no esté disponible en esta versión de la app."
      action="Ir al inicio"
      onAction={() => router.replace("/")}
    />
  );
}
