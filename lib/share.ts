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
