// Social share card (Open Graph / X) used by every public page: the white
// RidePerks logo on the blue gradient, the designer's "SOCIAL SHARE" cut to
// 1200 x 630 (artifacts/brand-assets.py, December 16, 2026). Renaming the
// file busts the caches WhatsApp, Facebook and X keep per image URL.
export const SHARE_IMAGE = {
  // Absolute, on the host that answers without a redirect: rideperks.app
  // sends a 307 to www, and some link-preview bots (WhatsApp, Facebook)
  // don't follow it for images.
  url: "https://www.rideperks.app/share-rideperks.jpg",
  width: 1200,
  height: 630,
  alt: "RidePerks",
};

/** The same card with "Comercios" under the wordmark, for /comercios
 *  (artifacts/share-comercios.py, December 16, 2026). */
export const SHARE_IMAGE_COMERCIOS = {
  url: "https://www.rideperks.app/share-comercios.jpg",
  width: 1200,
  height: 630,
  alt: "RidePerks Comercios",
};

/** The home page's title and description (also the root layout's default). */
export const SITE_TITLE = "RidePerks · Tu trabajo rinde más.";
export const SITE_DESCRIPTION =
  "El club de beneficios para conductores y motorizados de Uber, InDrive, PedidosYa y Uber Eats en Panamá. Descuentos en gasolina, comida, taller y salud.";

/**
 * Canonical address and share tags for a public page (December 16, 2026,
 * before Search Console, #53). `path` is relative ("/", "/about"): the root
 * layout's `metadataBase` makes it https://www.rideperks.app/…, the host
 * that answers 200. Next merges metadata shallowly, so a page that sets
 * `openGraph` replaces the layout's whole object: this one repeats it all.
 */
export function publicPage(path: string, title: string, description?: string, image = SHARE_IMAGE) {
  return {
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      siteName: "RidePerks",
      locale: "es_PA",
      type: "website" as const,
      images: [image],
    },
    twitter: {
      card: "summary_large_image" as const,
      title,
      description,
      images: [image],
    },
  };
}
