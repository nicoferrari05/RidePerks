// Linking an account as a business's owner (Admin → Comercios). Pure, so
// the tests can import it.

/**
 * Linking a different account needs the admin's confirmation, given for that
 * same account. Keeping or removing the owner doesn't.
 */
export function ownerLinkProblem(
  current: string | null,
  next: string,
  confirmed: unknown,
) {
  if (!next || next === current || confirmed === next) return null;
  return "Confirma con el comercio que el correo de esa cuenta es suyo antes de vincularla.";
}
