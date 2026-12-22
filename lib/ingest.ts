// Visits go to PostHog through /ingest on this domain (components/Analytics.tsx),
// so the browser attaches everything it holds for the site: the admin's, the
// driver's and the PIN's session cookies. PostHog needs none of it, so proxy.ts
// forwards the request without them.

/**
 * All that is passed on, and nothing else: whatever a browser or the hosting
 * adds tomorrow stays here. The visitor's address is for the country only.
 */
const FORWARDED_HEADERS = [
  "accept",
  "accept-encoding",
  "accept-language",
  "content-encoding",
  "content-length",
  "content-type",
  "if-modified-since",
  "if-none-match",
  "user-agent",
  "x-forwarded-for",
  "x-real-ip",
];

export function isIngest(pathname: string) {
  return pathname === "/ingest" || pathname.startsWith("/ingest/");
}

/** Where a visit goes: scripts come from PostHog's assets host. */
export function ingestTarget(pathname: string, search: string, region: string | undefined) {
  const path = pathname.slice("/ingest".length) || "/";
  const where = region === "eu" ? "eu" : "us";
  const host = path.startsWith("/static/") ? where + "-assets.i.posthog.com" : where + ".i.posthog.com";
  const target = new URL("https://" + host);
  // Set apart from the host, so "//other-site.com" stays a path of PostHog's.
  target.pathname = path;
  target.search = search;
  return target;
}

/** The visitor's headers without anything that signs them in. */
export function ingestHeaders(headers: Headers, host: string) {
  const clean = new Headers({ host });
  for (const name of FORWARDED_HEADERS) {
    const value = headers.get(name);
    if (value !== null) clean.set(name, value);
  }
  return clean;
}
