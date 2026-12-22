// A password copied from a chat or a note often brings a space or a line break
// with it, and the field hides it: the person sees "Revisa tu correo y
// contraseña" with the right password. Sign-in tries it as typed first, then
// without what surrounds it. Pure, so the tests can import it.
const EDGES = /^[\s\u200B-\u200D\u2060\uFEFF]+|[\s\u200B-\u200D\u2060\uFEFF]+$/g;

/** The password without its surrounding blanks, or null when that changes nothing. */
export function withoutEdges(password: string): string | null {
  const clean = password.replace(EDGES, "");
  return clean && clean !== password ? clean : null;
}
