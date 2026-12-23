"use client";
import { useEffect, useSyncExternalStore } from "react";
import type { ActionState } from "@/lib/platform/types";

// The line that says what just happened ("Conductor verificado."). The row it
// happened to leaves its list, so the message can't live inside it: any admin
// component calls announce(), and the frame shows it above the tabs.

let message: { text: string; id: number } | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const publish = (next: typeof message) => {
  message = next;
  listeners.forEach((listen) => listen());
};

export function announce(text: string) {
  clearTimeout(timer);
  publish({ text, id: Date.now() });
  // A long one (something was left half done) needs time to be read.
  timer = setTimeout(() => publish(null), Math.max(3600, text.length * 70));
}

/** A form's answer: good news above the tabs, a problem next to the button. */
export function Said({ state }: { state: ActionState }) {
  useEffect(() => {
    if (state.success) announce(state.success);
  }, [state]);
  return state.error ? (
    <p className="rp-error" role="alert">
      {state.error}
    </p>
  ) : null;
}

export function AdminStatus() {
  const now = useSyncExternalStore(
    (listen) => {
      listeners.add(listen);
      return () => void listeners.delete(listen);
    },
    () => message,
    () => null,
  );
  return (
    <div className="rp-admin-status" role="status" aria-live="polite">
      {now && <p key={now.id}>{now.text}</p>}
    </div>
  );
}
