import { useSyncExternalStore } from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

// Escanear's cover in RidePerks Comercios (December 10, 2026): the brand's
// night gradient by default, or the business's first photo when someone at
// the business picks "Foto" in Cuenta. A photo the business never meant as a
// banner (or none at all) shouldn't decide how the app looks. Kept on this
// phone, like Apariencia.

export type Cover = "gradient" | "photo";

const KEY = "rp_business_cover";
const listeners = new Set<() => void>();

function read(): Cover {
  try {
    const v = Platform.OS === "web" ? globalThis.localStorage?.getItem(KEY) : SecureStore.getItem(KEY);
    return v === "photo" ? "photo" : "gradient";
  } catch {
    return "gradient";
  }
}

let current: Cover = read();

export function setCover(next: Cover) {
  current = next;
  try {
    if (Platform.OS === "web") {
      if (next === "gradient") globalThis.localStorage?.removeItem(KEY);
      else globalThis.localStorage?.setItem(KEY, next);
    } else if (next === "gradient") void SecureStore.deleteItemAsync(KEY);
    else void SecureStore.setItemAsync(KEY, next);
  } catch {
    /* Applies for this session only. */
  }
  listeners.forEach((l) => l());
}

export function useCover(): Cover {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => current,
  );
}
