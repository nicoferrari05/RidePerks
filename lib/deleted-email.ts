// A deleted account's login keeps no email: closing it swaps the address
// for this placeholder, which frees the real one for a new sign-up (the
// user, December 17, 2026: a deleted account still showed its email in
// Admin and blocked signing up again with it). Nothing is ever sent here.
const DOMAIN = "eliminadas.rideperks.app";

export function deletedEmail(id: string) {
  return "cuenta-" + id + "@" + DOMAIN;
}

export function isDeletedEmail(email: string | null | undefined) {
  return Boolean(email && email.toLowerCase().endsWith("@" + DOMAIN));
}
