import { useCallback, useEffect, useRef, useState } from "react";
import { useIsFocused } from "expo-router";
import { api } from "./api";
import { remember } from "./saved-data";

// Screen data: shows what was loaded last time right away, then refreshes
// every time the screen comes into view (like the web's 30-second client
// cache, but always fresh after a change). Pull-to-refresh calls reload().

const cache = new Map<string, unknown>();

export function forgetCachedData() {
  cache.clear();
}

/** Screens saved on the phone (#9), shown until the server answers. */
export function restoreCachedData(entries: [string, unknown][]) {
  for (const [path, data] of entries) if (!cache.has(path)) cache.set(path, data);
}

/** Drops one screen's cached data so its next visit reloads it. */
export function invalidate(path: string) {
  cache.delete(path);
}

export function useApi<T>(path: string, enabled = true) {
  const [data, setData] = useState<T | undefined>(() => cache.get(path) as T | undefined);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    try {
      const next = await api<T>(path);
      cache.set(path, next);
      remember(path, next);
      if (mounted.current) {
        setData(next);
        setError(null);
      }
    } catch (e) {
      if (mounted.current)
        setError(e instanceof Error ? e.message : "No pudimos conectar.");
    }
  }, [path]);

  // Loads whenever the screen comes into view. useIsFocused, not
  // useFocusEffect: expo-router 58.1 sends no "focus" event to a screen that
  // a Protected guard puts in place of a blocked one (Comercios opens at "/",
  // the drivers' tabs, and lands on business), so useFocusEffect never ran
  // there and the business screens waited forever.
  const focused = useIsFocused();
  useEffect(() => {
    // load() sets state only after the server answers, never synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (focused && enabled) void load();
  }, [focused, load, enabled]);

  const reload = useCallback(async () => {
    setRefreshing(true);
    await load();
    if (mounted.current) setRefreshing(false);
  }, [load]);

  /** Local change before the server answers (favorites, ratings). */
  const mutate = useCallback(
    (update: (current: T) => T) => {
      setData((current) => {
        if (current === undefined) return current;
        const next = update(current);
        cache.set(path, next);
        remember(path, next);
        return next;
      });
    },
    [path],
  );

  /** refresh: reload quietly (polling), without the pull-to-refresh spinner. */
  return { data, error, refreshing, reload, refresh: load, mutate };
}
