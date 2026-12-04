import { useSyncExternalStore } from "react";

// Whether the last call to the server failed for lack of connection (#9).
// Screens then say they show what was saved; the next answer clears it.

let offline = false;
const listeners = new Set<() => void>();

export function setOffline(value: boolean) {
  if (offline === value) return;
  offline = value;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useOffline() {
  return useSyncExternalStore(subscribe, () => offline, () => false);
}
