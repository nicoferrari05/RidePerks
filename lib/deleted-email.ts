// A deleted account's login keeps no email: closing it swaps the address
// for this placeholder, which frees the real one for a new sign-up (the
// user, December 17, 2026: a deleted account still showed its email in
// Admin and blocked signing up again with it). Nothing is ever sent here.
const DOMAIN = "eliminadas.rideperks.app";

export function deletedEmail(id: string) {
  return "cuenta-" + id + "@" + DOMAIN;
}

/**
 * The demo accounts (scripts/seed-demo-accounts.mjs) sign in with addresses
 * that have no mailbox. Every email sent to one bounces, and bounces hurt
 * the delivery of the real ones, so nothing is sent there either.
 */
export function isDemoEmail(email: string | null | undefined) {
  return /\.(conductor|comercio)@rideperks\.app$/i.test(email || "");
}

export function isDeletedEmail(email: string | null | undefined) {
  return Boolean(email && email.toLowerCase().endsWith("@" + DOMAIN));
}
