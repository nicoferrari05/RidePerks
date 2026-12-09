import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";

// The driver catalog (benefits, businesses, the catalog switch) is the same
// for every driver, and every Inicio, Beneficios and Comercios screen, on
// the web and in the apps, used to read it from the database again. Since
// December 9, 2026 it is kept in Next's data cache: read at most once every
// few minutes, and dropped at once whenever an admin or a business changes
// something in it (refreshCatalog, next to every revalidatePath("/driver")
// that follows a catalog change). Per-driver data (favorites, codes,
// savings, access) is never cached here.

export const CATALOG_TAG = "catalog";

/** Longest a catalog read is reused if nothing drops it first. */
export const CATALOG_SECONDS = 300;

/** Wraps a catalog read (no cookies or headers inside: it is shared). */
export function catalogCached<Args extends unknown[], Result>(
  read: (...args: Args) => Promise<Result>,
  key: string,
  seconds = CATALOG_SECONDS,
) {
  return unstable_cache(read, ["catalog", key], { tags: [CATALOG_TAG], revalidate: seconds });
}

/** Call after any change to benefits, businesses or the catalog switch. */
export function refreshCatalog() {
  revalidateTag(CATALOG_TAG, { expire: 0 });
}
