import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/platform/public-catalog";

// Search engines may read the public site; signed-in areas, the API and the
// counter screens stay out (#33).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/business/register"],
      disallow: ["/api/", "/admin", "/driver", "/business/", "/account", "/pin", "/r/", "/recover", "/unsubscribe", "/auth"],
    },
    sitemap: SITE_URL + "/sitemap.xml",
  };
}
