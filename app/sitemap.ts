import type { MetadataRoute } from "next";
import {
  SEO_CATEGORIES,
  SITE_URL,
  categoryCounts,
  publicCatalog,
  type SeoSlug,
} from "@/lib/platform/public-catalog";

// The public pages Google should find (#33). Category pages are listed only
// once they have businesses (empty ones are noindex). Rebuilt hourly.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const counts = categoryCounts(await publicCatalog());
  const page = (path: string, priority: number): MetadataRoute.Sitemap[number] => ({
    url: SITE_URL + path,
    changeFrequency: "weekly",
    priority,
  });
  return [
    page("", 1),
    page("/descuentos", 0.9),
    ...(Object.keys(SEO_CATEGORIES) as SeoSlug[])
      .filter((slug) => counts[slug])
      .map((slug) => page("/descuentos/" + slug, 0.8)),
    page("/comercios", 0.8),
    page("/about", 0.6),
    // Not /register or /business/register: they are noindex, and Search
    // Console reports a sitemap URL marked noindex as an error.
    page("/terminos", 0.2),
    page("/privacidad", 0.2),
    page("/normas-comercios", 0.2),
    page("/eliminar-cuenta", 0.1),
  ];
}
