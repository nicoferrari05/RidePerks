// The browser's rules about what a page may load (Content Security Policy).
// Used by next.config.mjs (every page) and proxy.ts (the admin).

const dev = process.env.NODE_ENV !== "production";
const join = (rules) => rules.join("; ");

const always = ["object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'"];
const shared = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.supabase.co https://tiles.openfreemap.org",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  "form-action 'self'",
  ...always,
];

/**
 * Enforced on every page but the admin's: no plugins, no <base> moved
 * elsewhere, never inside another site's frame. None of it touches what
 * Yappy's payment button loads.
 */
export const baseCsp = join(always);

/**
 * The full policy for those pages, only reported: Yappy's button loads
 * scripts and frames of its own that we can't inspect, and a payment must not
 * break. Once a real payment on /driver/membership shows nothing blocked in
 * the browser's console, it can take baseCsp's place.
 */
export const reportedCsp = join([
  ...shared,
  "script-src 'self' 'unsafe-inline'" +
    (dev ? " 'unsafe-eval'" : "") +
    " https://bt-cdn.yappy.cloud https://challenges.cloudflare.com",
  "connect-src 'self' https://*.supabase.co https://*.yappy.cloud https://*.bgeneral.cloud https://challenges.cloudflare.com https://tiles.openfreemap.org",
  "frame-src https://*.yappy.cloud https://*.bgeneral.cloud https://challenges.cloudflare.com",
]);

/**
 * Enforced on the admin, where there are no payments and one injected script
 * would reach everything: only scripts carrying this visit's own number run.
 * @param {string} nonce
 */
export const adminCsp = (nonce) =>
  join([
    ...shared,
    "script-src 'self' 'nonce-" + nonce + "' 'strict-dynamic'" + (dev ? " 'unsafe-eval'" : ""),
    "connect-src 'self' https://*.supabase.co https://tiles.openfreemap.org",
    "frame-src 'none'",
  ]);
