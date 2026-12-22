import { scrubBreadcrumb, scrubEvent } from "@/lib/sentry-scrub";

// Sentry for the web (December 15, 2026): errors only, no session replay,
// no tracing, nothing that identifies a person. Off until
// NEXT_PUBLIC_SENTRY_DSN is set (Vercel), and never in `next dev`.
// Used by instrumentation-client.ts (browser) and instrumentation.ts
// (server). The browser sends through /sentry-tunnel on this domain
// (app/sentry-tunnel/route.ts), so the CSP needs no new host and ad blockers
// don't drop the reports. Project `rideperks-web` in the `rideperks`
// organization (US region).
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() || undefined;

export const sentryEnabled = Boolean(dsn) && process.env.NODE_ENV === "production";

export const sentryOptions = {
  dsn,
  enabled: sentryEnabled,
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.NODE_ENV,
  // No user, cookies, headers, bodies or query strings. lib/sentry-scrub.ts
  // then removes what can still slip into messages and breadcrumbs.
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
  },
  beforeSend: scrubEvent,
  beforeBreadcrumb: scrubBreadcrumb,
  // Noise that would spend the free plan's 5,000 errors a month: lost
  // connections on phones, a browser quirk and browser extensions.
  ignoreErrors: [
    "ResizeObserver loop",
    "Failed to fetch",
    "Load failed",
    "NetworkError when attempting to fetch resource",
    "Non-Error promise rejection captured",
    // The counter's camera closed while it was still opening: nothing broke.
    "The play() request was interrupted",
  ],
};
