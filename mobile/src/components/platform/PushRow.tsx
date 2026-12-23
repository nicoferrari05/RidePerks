import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { MenuRow } from "@/components/platform/ui";
import { openPhoneSettings } from "@/lib/ask";
import { pushState, registerForPush, type PushState } from "@/lib/push";

/**
 * Cuenta → "Avisos en el teléfono": the way back for someone who said "Ahora
 * no" or refused the system's question (December 23, 2026; there was none).
 * It asks when the phone still lets the app ask, and opens the phone's
 * settings when it doesn't. Not drawn where the app has no push (Android).
 */
export function PushRow() {
  const [state, setState] = useState<PushState | null>(null);
  const look = useCallback(() => void pushState().then(setState), []);
  useFocusEffect(look);
  // Back from the phone's settings.
  useEffect(() => {
    const listener = AppState.addEventListener("change", (now) => {
      if (now !== "active") return;
      void pushState().then((next) => {
        setState(next);
        if (next === "on") void registerForPush({ ask: false });
      });
    });
    return () => listener.remove();
  }, []);
  if (!state) return null;
  return (
    <MenuRow
      label="Avisos en el teléfono"
      value={state === "on" ? "Activados" : "Activar"}
      onPress={() => {
        if (state === "off") void registerForPush().then(look);
        else openPhoneSettings();
      }}
    />
  );
}
