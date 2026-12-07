"use client";

// Platform theme (light / dark), separate from the landing. Cuenta →
// Apariencia offers Auto (the default: follows the device's light/dark
// setting, live), Claro and Oscuro, like the phone app (same key,
// rp_app_theme; no stored value means Auto). The attribute on <html> is set
// before paint by PlatformThemeScript and read by the tokens in
// app/platform.css.
import { useEffect, useSyncExternalStore } from "react";

type AppTheme = "light" | "dark";
type Preference = "system" | AppTheme;
const KEY = "rp_app_theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";
const listeners = new Set<() => void>();

function preference(): Preference {
  try {
    const value = localStorage.getItem(KEY);
    if (value === "dark" || value === "light") return value;
  } catch {
    /* Storage blocked: follow the device. */
  }
  return "system";
}
function resolve(choice: Preference): AppTheme {
  if (choice !== "system") return choice;
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}
function apply(theme: AppTheme | null) {
  if (theme) document.documentElement.dataset.rpTheme = theme;
  else delete document.documentElement.dataset.rpTheme;
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Re-applies the theme on client navigation, follows the device while on
 * Auto, and clears it on leave. */
export function PlatformThemeSync() {
  useEffect(() => {
    apply(resolve(preference()));
    const media = window.matchMedia(DARK_QUERY);
    const onChange = () => {
      if (preference() === "system") apply(resolve("system"));
    };
    media.addEventListener("change", onChange);
    return () => {
      media.removeEventListener("change", onChange);
      apply(null);
    };
  }, []);
  return null;
}

/** Auto / Claro / Oscuro control for the settings screens. */
export function ThemeSetting() {
  const choice = useSyncExternalStore(subscribe, preference, () => "system" as const);
  const choose = (value: Preference) => {
    try {
      if (value === "system") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, value);
    } catch {
      /* Applies for this visit only. */
    }
    apply(resolve(value));
  };
  const options: { id: Preference; label: string }[] = [
    { id: "system", label: "Auto" },
    { id: "light", label: "Claro" },
    { id: "dark", label: "Oscuro" },
  ];
  return (
    <div className="rp-segmented" role="group" aria-label="Apariencia">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={choice === option.id}
          onClick={() => choose(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
