// Small texts the admin's screens share.

/** A WhatsApp chat with a message ready, or null without a usable phone. */
export function chatLink(phone: string | null | undefined, text: string) {
  const digits = (phone || "").replace(/\D/g, "");
  if (digits.length < 8) return null;
  // Panama numbers are often typed without the country code.
  return (
    "https://wa.me/" +
    (digits.length === 8 ? "507" : "") +
    digits +
    "?text=" +
    encodeURIComponent(text)
  );
}

export const firstName = (name: string | null | undefined) => (name || "").trim().split(/\s+/)[0] || "";

const DAY = 86400000;
/** "hoy", "ayer", "hace 12 días", "hace 3 meses": how long something waits. */
export function sinceLabel(iso: string, now: number) {
  // Whole days on Panama's calendar (UTC-5), not 24-hour blocks.
  const day = (t: number) => Math.floor((t - 5 * 3600000) / DAY);
  const days = Math.max(0, day(now) - day(new Date(iso).getTime()));
  if (days === 0) return "hoy";
  if (days === 1) return "ayer";
  if (days < 60) return "hace " + days + " días";
  return "hace " + Math.floor(days / 30) + " meses";
}
