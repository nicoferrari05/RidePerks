import { POST as forwardToSentry } from "@sentry/nextjs/tunnel";

// The browser's Sentry reports arrive here (instrumentation-client.ts) and
// go on to Sentry. Only envelopes for this site's own DSN are forwarded, and
// without the request's cookies.
//
// Sentry's tunnel also passes on the visitor's IP (from these headers) so
// Sentry can tell the city. Sentry doesn't keep the IP (project setting),
// but it did keep the city (checked December 15, 2026), and the privacy
// policy promises no location. So the IP headers never leave this route.
const CLIENT_IP_HEADERS = ["cf-connecting-ip", "x-vercel-forwarded-for", "x-forwarded-for", "x-real-ip", "forwarded"];

export async function POST(request: Request): Promise<Response> {
  const headers = new Headers(request.headers);
  for (const name of CLIENT_IP_HEADERS) headers.delete(name);
  const withoutIp = new Request(request.url, {
    method: "POST",
    headers,
    body: request.body,
    duplex: "half",
  } as RequestInit);
  return forwardToSentry(withoutIp);
}
