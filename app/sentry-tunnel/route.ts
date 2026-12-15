// The browser's Sentry reports arrive here (instrumentation-client.ts) and
// go on to Sentry. Only envelopes for this site's own DSN are forwarded, and
// without the request's headers or cookies.
export { POST } from "@sentry/nextjs/tunnel";
