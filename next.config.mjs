import { networkInterfaces } from "node:os";
import { withSentryConfig } from "@sentry/nextjs/config";

const isDev = process.env.NODE_ENV !== "production";
// This computer's own addresses on the local network. Read at startup, so a
// new Wi-Fi address only needs a dev server restart.
const lanAddresses = isDev
  ? Object.values(networkInterfaces())
      .flat()
      .filter((net) => net && net.family === "IPv4" && !net.internal)
      .map((net) => net.address)
  : [];
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'" +
    (isDev ? " 'unsafe-eval'" : "") +
    " https://bt-cdn.yappy.cloud https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.supabase.co https://tiles.openfreemap.org",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co https://*.yappy.cloud https://*.bgeneral.cloud https://challenges.cloudflare.com https://tiles.openfreemap.org",
  "frame-src https://*.yappy.cloud https://*.bgeneral.cloud https://challenges.cloudflare.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // No floating "N" route badge in development (errors still show).
  devIndicators: false,
  // PostHog (#28): the browser sends visits to /ingest on this domain and
  // these rewrites pass them on, so the CSP needs no new host. PostHog's
  // paths end in "/", which a trailing-slash redirect would break.
  skipTrailingSlashRedirect: true,
  async rewrites() {
    const region = process.env.NEXT_PUBLIC_POSTHOG_REGION === "eu" ? "eu" : "us";
    return [
      {
        source: "/ingest/static/:path*",
        destination: `https://${region}-assets.i.posthog.com/static/:path*`,
      },
      {
        source: "/ingest/:path*",
        destination: `https://${region}.i.posthog.com/:path*`,
      },
    ];
  },
  // The savings share card reads its fonts and logo from disk
  // (lib/platform/share-card.tsx); make sure they ship with those routes.
  outputFileTracingIncludes: {
    "/driver/share-card": ["./assets/share-card/*", "./public/brand/rideperks-lockup-navy.png"],
    "/api/app/driver/share-card": ["./assets/share-card/*", "./public/brand/rideperks-lockup-navy.png"],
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
          // Report-only until the Yappy payment button is confirmed to work
          // under it (it loads third-party scripts/frames we can't inspect).
          // Check the browser console on /driver/membership, then rename the
          // key to "Content-Security-Policy" to enforce.
          {
            key: "Content-Security-Policy-Report-Only",
            value: csp,
          },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=(self)",
          },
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
