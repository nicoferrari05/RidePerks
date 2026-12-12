// Business PIN format (December 10, 2026, the user's decision): the
// business's initials, "RP" and six random letters or numbers, e.g.
// ACRP7K4QM2 for Auto Centro. Ten letters or numbers, never case-sensitive.
// The random part (six since December 12, 2026) is what makes it hard to
// guess; the business's internal code (ACRP26001: initials, RP, year,
// number) is not a PIN and lives only in the merchant tracker.
// Client-safe: no node modules here (the admin form suggests a PIN with it).

/** Uppercase, without spaces or dashes, the way it's checked and hashed. */
export function normalizePin(raw: unknown) {
  return String(raw ?? "")
    .toUpperCase()
    .replace(/[\s-]/g, "");
}

/** What staff may type to sign in: older, shorter PINs (6 to 9) still work. */
export const PIN_ENTRY = /^[A-Z0-9]{6,10}$/;
/** What a new PIN must be. */
export const PIN_NEW = /^[A-Z0-9]{10}$/;
/** How many characters at the end of a new PIN are random. */
export const PIN_RANDOM = 6;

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

/** The random end of a PIN is easy to guess: repeated characters or a run. */
export function weakPinTail(pin: string) {
  const tail = pin.slice(-PIN_RANDOM);
  if (new Set(tail).size < 4) return true;
  const codes = [...tail].map((c) => c.charCodeAt(0));
  const step = codes[1] - codes[0];
  return (
    Math.abs(step) === 1 &&
    codes.every((c, i) => i === 0 || c - codes[i - 1] === step)
  );
}

/** A fresh suggestion: initials + RP + six random characters. */
export function suggestPin(name: string) {
  for (;;) {
    const bytes = new Uint32Array(PIN_RANDOM);
    crypto.getRandomValues(bytes);
    const tail = [...bytes].map((n) => RANDOM[n % RANDOM.length]).join("");
    if (!weakPinTail(tail)) return pinInitials(name) + "RP" + tail;
  }
}
