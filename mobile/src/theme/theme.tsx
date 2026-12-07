import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import * as SecureStore from "expo-secure-store";
import * as SystemUI from "expo-system-ui";
import { Appearance, Platform, useColorScheme } from "react-native";
import { platform, type PlatformColors } from "./tokens";

// Cuenta → Apariencia, like the web (same key, rp_app_theme): Auto follows
// the phone's own light/dark setting, which is the default; Claro and
// Oscuro pin one. The choice is also handed to the native side
// (Appearance.setColorScheme), so what iOS and Android draw themselves
// follows it too: the native tab bar and its Liquid Glass, alerts, the
// keyboard, maps. Before, app.json pinned the native side to light, so the
// iPhone tab bar stayed light in Oscuro.

export type Mode = "light" | "dark";
export type Preference = "system" | Mode;
const KEY = "rp_app_theme";

type ThemeValue = {
  /** What is on screen now. */
  mode: Mode;
  /** What the person chose in Apariencia. */
  preference: Preference;
  c: PlatformColors;
  setPreference: (preference: Preference) => void;
};

const ThemeContext = createContext<ThemeValue>({
  mode: "light",
  preference: "system",
  c: platform.light,
  setPreference: () => {},
});

function parse(value: string | null | undefined): Preference {
  return value === "dark" || value === "light" ? value : "system";
}

/** Read at start-up, synchronously, so the first frame is already right. */
function readPreference(): Preference {
  try {
    return parse(Platform.OS === "web" ? globalThis.localStorage?.getItem(KEY) : SecureStore.getItem(KEY));
  } catch {
    return "system";
  }
}

function savePreference(preference: Preference) {
  try {
    if (Platform.OS === "web") {
      if (preference === "system") globalThis.localStorage?.removeItem(KEY);
      else globalThis.localStorage?.setItem(KEY, preference);
    } else if (preference === "system") void SecureStore.deleteItemAsync(KEY);
    else void SecureStore.setItemAsync(KEY, preference);
  } catch {
    /* Applies for this session only. */
  }
}

/** Hands the choice to the native side (the web has nothing to override). */
function applyNative(preference: Preference) {
  if (Platform.OS === "web") return;
  try {
    Appearance.setColorScheme(preference === "system" ? "auto" : preference);
  } catch {
    /* An older runtime without overrides: the app's own screens still follow. */
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<Preference>(readPreference);
  // With an override in place this reports the override; with "auto" it is
  // the phone's setting, and it changes live when the phone switches.
  const scheme = useColorScheme();
  useEffect(() => {
    applyNative(preference);
    // Only the stored choice at start-up; setPreference applies later ones.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const setPreference = useCallback((next: Preference) => {
    applyNative(next);
    setPreferenceState(next);
    savePreference(next);
  }, []);
  const mode: Mode = preference === "system" ? (scheme === "dark" ? "dark" : "light") : preference;
  // The window behind every screen, seen for a frame during transitions and
  // when the keyboard opens: keep it the page colour, never a white flash.
  useEffect(() => {
    if (Platform.OS !== "web") void SystemUI.setBackgroundColorAsync(platform[mode].bg).catch(() => {});
  }, [mode]);
  const value = useMemo(
    () => ({ mode, preference, c: platform[mode], setPreference }),
    [mode, preference, setPreference],
  );
  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme() {
  return use(ThemeContext);
}

/** Styles that follow the theme: `const s = useStyles(makeStyles)`. */
export function useStyles<T>(factory: (c: PlatformColors) => T): T {
  const { c } = useTheme();
  return useMemo(() => factory(c), [factory, c]);
}
