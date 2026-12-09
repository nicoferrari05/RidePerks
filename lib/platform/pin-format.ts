// Business PIN format (December 10, 2026, the user's decision): the
// business's initials, "RP" and four random letters or numbers, e.g.
// ACRP7K4Q for Auto Centro. Letters and numbers, 8 to 10 characters, never
// case-sensitive. The random part is what makes it hard to guess; the
// business's internal code (ACRP26001: initials, RP, year, number) is not a
// PIN and lives only in the merchant tracker.
// Client-safe: no node modules here (the admin form suggests a PIN with it).

/** Uppercase, without spaces or dashes, the way it's checked and hashed. */
export function normalizePin(raw: unknown) {
  return String(raw ?? "")
    .toUpperCase()
    .replace(/[\s-]/g, "");
}

/** What staff may type to sign in: older all-number PINs (6 to 8) still work. */
export const PIN_ENTRY = /^[A-Z0-9]{6,10}$/;
/** What a new PIN must be. */
export const PIN_NEW = /^[A-Z0-9]{8,10}$/;

// No 0/O or 1/I/L: the PIN is read out loud and typed on phones.
const RANDOM = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** "Auto Centro" or "AutoCentro" -> "AC"; one plain word -> its first two letters. */
export function pinInitials(name: string) {
  const plain = name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .trim();
  const words = plain.split(/\s+/).filter(Boolean);
  const initials =
    words.length >= 2
      ? words[0][0] + words[1][0]
      : (words[0] || "RP").slice(0, 2);
  return initials.toUpperCase().padEnd(2, "X");
}

/** A fresh suggestion: initials + RP + four random characters. */
export function suggestPin(name: string) {
  const bytes = new Uint32Array(4);
  crypto.getRandomValues(bytes);
  const tail = [...bytes].map((n) => RANDOM[n % RANDOM.length]).join("");
  return pinInitials(name) + "RP" + tail;
}
