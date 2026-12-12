// The staff invitation as people paste it: the link the owner shared, the
// whole message it came in, or just its code. Pure, so the tests can import it.
export function readInvite(text: unknown): string | null {
  if (typeof text !== "string" || text.length > 2000) return null;
  const found =
    /[?&]invite=([a-f0-9]{64})(?![a-f0-9])/i.exec(text) ||
    /^\s*([a-f0-9]{64})\s*$/i.exec(text);
  return found ? found[1].toLowerCase() : null;
}
