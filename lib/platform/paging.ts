// Pages of the catalog for the app (December 18, 2026, the user's request:
// with many benefits, each driver loads a small batch and the next one as
// they scroll). The catalog itself is cached on the server
// (catalog-cache.ts), so a page costs no database query; what it saves is
// the download and the drawing on the phone.
//
// Newest first, and the cursor is the last item's own place (time and id),
// not a count: a benefit added or paused while someone scrolls neither
// repeats nor skips anything on the next page.

export type Keyed = { id: string; created_at?: string | null };

export const PAGE_SIZE = 20;
export const PAGE_MAX = 50;

type Place = { t: number; id: string };

function placeOf(item: Keyed): Place {
  return { t: Date.parse(item.created_at ?? "") || 0, id: item.id };
}

/** Newest first; the same time falls back to the id, so the order is total. */
function newestFirst(a: Place, b: Place) {
  if (a.t !== b.t) return b.t - a.t;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

export function encodeCursor(item: Keyed) {
  const p = placeOf(item);
  return p.t + "~" + p.id;
}

export function decodeCursor(cursor: string | null | undefined): Place | null {
  if (!cursor) return null;
  const m = /^(\d{1,16})~([0-9a-zA-Z-]{1,64})$/.exec(cursor);
  return m ? { t: Number(m[1]), id: m[2] } : null;
}

export function pageLimit(value: string | null | undefined) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1) return PAGE_SIZE;
  return Math.min(PAGE_MAX, Math.floor(n));
}

/** The items after `cursor` (or the first ones), and the cursor for the rest. */
export function pageAfter<T extends Keyed>(items: T[], cursor: string | null | undefined, limit = PAGE_SIZE) {
  const sorted = items
    .map((item) => ({ item, place: placeOf(item) }))
    .sort((a, b) => newestFirst(a.place, b.place));
  const after = decodeCursor(cursor);
  let start = 0;
  if (after) {
    start = sorted.findIndex((x) => newestFirst(after, x.place) < 0);
    if (start < 0) start = sorted.length;
  }
  const slice = sorted.slice(start, start + limit);
  const more = start + limit < sorted.length;
  return {
    items: slice.map((x) => x.item),
    next: more && slice.length ? encodeCursor(slice[slice.length - 1].item) : null,
  };
}
