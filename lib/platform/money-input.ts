/**
 * An amount as people type it at a counter: "25.50", "25,50", "$1,250.50",
 * "1.250,50" or "1,250". Null when it isn't an amount. "1,250" used to be
 * saved as $1.25 (December 21, 2026).
 */
export function readAmount(raw: unknown): number | null {
  const text = String(raw ?? "").replace(/[$\s]/g, "");
  if (!/^\d[\d.,]*$/.test(text)) return null;
  const last = Math.max(text.lastIndexOf("."), text.lastIndexOf(","));
  const cents = last < 0 ? "" : text.slice(last + 1);
  // Two digits or fewer after the last mark are cents; three are thousands.
  const decimal = last >= 0 && cents.length <= 2;
  const whole = decimal ? text.slice(0, last) : text;
  if (/[.,]/.test(whole) && !/^\d{1,3}([.,]\d{3})+$/.test(whole)) return null;
  const value = Number(whole.replace(/[.,]/g, "") + "." + (decimal ? cents || "0" : "0"));
  return Number.isFinite(value) ? value : null;
}
