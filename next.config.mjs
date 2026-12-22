import { networkInterfaces } from "node:os";
import { withSentryConfig } from "@sentry/nextjs/config";
import { baseCsp, reportedCsp } from "./lib/csp.mjs";

const isDev = process.env.NODE_ENV !== "production";
// This computer's own addresses on the local network. Read at startup, so a
// new Wi-Fi address only needs a dev server restart.
const lanAddresses = isDev
  ? Object.values(networkInterfaces())
      .flat()
      .filter((net) => net && net.family === "IPv4" && !net.internal)
      .map((net) => net.address)
  : [];
/** @type {import('next').NextConfig} */
const nextConfig = {
  // No floating "N" route badge in development (errors still show).
  devIndicators: false,
  // PostHog's paths end in "/", which a trailing-slash redirect would break
  // (proxy.ts sends /ingest there without the session cookies).
  skipTrailingSlashRedirect: true,
  // The savings share card reads its fonts and logo from disk
  // (lib/platform/share-card.tsx); make sure they ship with those routes.
  outputFileTracingIncludes: {
    "/driver/share-card": ["./assets/share-card/*", "./public/brand/rideperks-logo-color.png"],
    "/api/app/driver/share-card": ["./assets/share-card/*", "./public/brand/rideperks-logo-color.png"],
  },
  // Lets a phone on the same Wi-Fi load the dev server's scripts (dev only).
  allowedDevOrigins: lanAddresses,
  experimental: {
    serverActions: { bodySizeLimit: "6mb" },
    // Keep visited screens in the client cache for 30s so moving between
    // dock tabs is instant. Server actions still refresh what they change
    // (revalidatePath clears this cache).
    staleTimes: { dynamic: 30 },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=(self)",
          },
        ],
      },
      {
        // The admin gets a stricter one from proxy.ts, new on every visit.
        source: "/((?!admin(?:/|$)).*)",
        headers: [
          { key: "Content-Security-Policy", value: baseCsp },
          { key: "Content-Security-Policy-Report-Only", value: reportedCsp },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};
// Sentry (lib/sentry-config.ts): builds inject debug ids and, when
// SENTRY_AUTH_TOKEN is set (Vercel, a secret), upload the source maps so
// errors point at the real file and line, then delete the maps Sentry turned
// on so they are never served. Without the token nothing is uploaded and the
// build goes on as before.
export default withSentryConfig(nextConfig, {
  org: "rideperks",
  project: "rideperks-web",
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  telemetry: false,
  widenClientFileUpload: true,
});
