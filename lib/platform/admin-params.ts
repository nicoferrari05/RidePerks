// Reading an admin list's address: anything odd in it falls back to the start.

/** `?page=2` is the third page. */
export const pageNumber = (value: unknown) =>
  Math.max(0, Math.min(10000, Number.parseInt(String(value ?? "")) || 0));

export const searchText = (value: unknown) =>
  (typeof value === "string" ? value : "").trim().slice(0, 100);

/** The view named in the address, or the first one. */
export const viewIn = <V extends string>(views: readonly V[], value: unknown): V =>
  views.find((v) => v === value) ?? views[0];

/** An address of this list; empty values are left out. */
export function listHref(base: string, params: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (value) query.set(key, String(value));
  const text = query.toString();
  return base + (text ? "?" + text : "");
}
