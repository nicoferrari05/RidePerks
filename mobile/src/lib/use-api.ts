import { useCallback, useEffect, useRef, useState } from "react";
import { useIsFocused } from "expo-router";
import { isScreenData } from "./answer";
import { api, ApiError } from "./api";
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
  for (const [path, data] of entries) if (!cache.has(path) && isScreenData(data)) cache.set(path, data);
}

/** Drops one screen's cached data so its next visit reloads it. */
export function invalidate(path: string) {
  cache.delete(path);
}

export function useApi<T>(path: string, enabled = true) {
  // What is on screen knows which path it belongs to. When the path changes
  // (another search, filter or period) the new one's saved data shows at
  // once; without any, the old stays with `stale` on, so the screen can dim
  // it, until the answer arrives. A late answer for an old path is ignored.
  const [state, setState] = useState<{ path: string; data?: T; error: string | null; gone?: boolean }>(() => ({
    path,
    data: cache.get(path) as T | undefined,
    error: null,
  }));
  const [refreshing, setRefreshing] = useState(false);
  const mounted = useRef(true);
  const current = useRef(path);
  if (state.path !== path && cache.has(path)) setState({ path, data: cache.get(path) as T, error: null });
  const stale = state.path !== path;
  const { data } = state;
  const error = stale ? null : state.error;
  /** The server says it does not exist (a benefit that was taken down). */
  const gone = !stale && state.gone === true;

  useEffect(() => {
    current.current = path;
  }, [path]);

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
      if (mounted.current && current.current === path) setState({ path, data: next, error: null });
    } catch (e) {
      if (mounted.current && current.current === path)
        setState((s) => ({
          path,
          data: s.path === path ? s.data : undefined,
          gone: e instanceof ApiError && e.status === 404,
          error: e instanceof Error ? e.message : "No pudimos conectar.",
        }));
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
      setState((s) => {
        if (s.path !== path || s.data === undefined) return s;
        const next = update(s.data);
        cache.set(path, next);
        remember(path, next);
        return { ...s, data: next };
      });
    },
    [path],
  );

  /** refresh: reload quietly (polling), without the pull-to-refresh spinner. */
  return { data, error, gone, stale, refreshing, reload, refresh: load, mutate };
}

/**
 * A list in pages (Beneficios, December 18, 2026): the first page works like
 * any screen (saved, shown at once, refreshed on each visit); `loadMore`
 * appends the next one, which the screen asks for before the driver reaches
 * the end. A new `path` (another search or filter) starts over.
 */
export function usePagedApi<T extends { next?: string | null }, Item extends { id: string }>(
  path: string,
  itemsOf: (page: T) => Item[],
  enabled = true,
) {
  const first = useApi<T>(path, enabled);
  const [more, setMore] = useState<{ path: string; items: Item[]; next: string | null } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const busy = useRef(false);
  const currentPath = useRef(path);
  useEffect(() => {
    currentPath.current = path;
  }, [path]);

  // Pages loaded for another search don't count (no effect needed).
  const extra = more && more.path === path ? more : null;
  const cursor = first.stale ? null : extra ? extra.next : (first.data?.next ?? null);

  const loadMore = useCallback(async () => {
    if (busy.current || !cursor) return;
    busy.current = true;
    setLoadingMore(true);
    const forPath = path;
    try {
      const page = await api<T>(path + (path.includes("?") ? "&" : "?") + "cursor=" + encodeURIComponent(cursor));
      if (currentPath.current !== forPath) return;
      setMore((old) => ({
        path: forPath,
        items: [...(old && old.path === forPath ? old.items : []), ...itemsOf(page)],
        next: page.next ?? null,
      }));
    } catch {
      /* The next scroll to the end tries again. */
    } finally {
      busy.current = false;
      setLoadingMore(false);
    }
  }, [cursor, path, itemsOf]);

  const items = (() => {
    const head = first.data ? itemsOf(first.data) : [];
    if (!extra) return head;
    const ids = new Set(head.map((x) => x.id));
    return [...head, ...extra.items.filter((x) => !ids.has(x.id))];
  })();

  const reload = useCallback(async () => {
    setMore(null);
    await first.reload();
  }, [first]);

  return { ...first, reload, items, loadMore, loadingMore, hasMore: Boolean(cursor) };
}
