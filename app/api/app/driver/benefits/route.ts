import { appOptions, appRoute, requireAppProfile } from "@/lib/platform/app-api";
import { benefitsData, NO_FILTER } from "@/lib/platform/driver-screens";
import { benefitTile } from "@/lib/platform/app-driver";
import { pageAfter, pageLimit } from "@/lib/platform/paging";

// Beneficios. With `limit` (the app since December 18, 2026): one page of
// the catalog, newest first, already filtered here by the search,
// category, "Abierto ahora" and "Favoritos" (the same rules as the web),
// with `next` for the following page. Without it (older app builds): the
// whole catalog, which those builds filter on the phone.
export const GET = appRoute(async (request) => {
  const p = await requireAppProfile("driver");
  const params = new URL(request.url).searchParams;
  const paged = params.has("limit");
  const filter = paged
    ? {
        q: (params.get("q") ?? "").trim().slice(0, 100),
        category: (params.get("category") ?? "").slice(0, 40),
        open: params.get("open") === "1",
        saved: params.get("saved") === "1",
      }
    : NO_FILTER;
  const { live, benefits, favorites } = await benefitsData(p, filter);
  if (!paged)
    return {
      live,
      benefits: benefits.map(benefitTile),
      saved: [...favorites],
    };
  const page = pageAfter(benefits, params.get("cursor"), pageLimit(params.get("limit")));
  return {
    live,
    benefits: page.items.map(benefitTile),
    saved: [...favorites],
    next: page.next,
    total: benefits.length,
  };
});

export const OPTIONS = appOptions;
