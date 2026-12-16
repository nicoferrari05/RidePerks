import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RidePerks",
    short_name: "RidePerks",
    description: "Tu club de beneficios para conductores en Panamá.",
    start_url: "/driver/dashboard",
    scope: "/",
    display: "standalone",
    // Launch splash in the icon's blue; the app itself is white.
    background_color: "#007ffa",
    theme_color: "#ffffff",
    lang: "es-PA",
    icons: [
      // New names with the logo of December 16, 2026 (artifacts/brand-assets.py).
      { src: "/rp-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/rp-icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/rp-icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
