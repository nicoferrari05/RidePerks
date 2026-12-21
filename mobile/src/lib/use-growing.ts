import { useCallback, useState } from "react";

/**
 * A long list drawn a piece at a time: the first `step` rows, and more each
 * time the scroll gets near the end (Screen's onEndReached). Drawing 500
 * rows at once froze Actividad for a moment on opening. `key` starts over
 * (another filter or order).
 */
export function useGrowing(total: number, step: number, key = "") {
  const [shown, setShown] = useState({ key, count: step });
  const count = shown.key === key ? shown.count : step;
  const grow = useCallback(() => {
    if (count < total) setShown({ key, count: count + step });
  }, [count, total, step, key]);
  return { count: Math.min(count, total), grow };
}
