export type Profile = {
  id: string;
  full_name: string;
  phone: string | null;
  platform: string | null;
  status: "pending" | "verified" | "rejected" | "suspended";
  role: "driver" | "business";
  created_at: string;
  closed_at: string | null;
  onboarded_at?: string | null;
  /** Monthly summary email for drivers without membership (lib/monthly.ts). */
  summary_email?: boolean;
  /** Still sees test businesses (the team and the store review accounts). */
  is_tester?: boolean;
};
/** Seven days from domingo (0); each null (closed) or [open, close]. */
export type WeekHours = ([string, string] | null)[];
export type Business = {
  id: string;
  name: string;
  category: string;
  address: string;
  phone: string | null;
  description: string;
  is_active: boolean;
  /** A "[PRUEBA]" business: hidden from drivers who aren't testers. */
  is_test?: boolean;
  owner_user_id: string | null;
  pin_set_at?: string | null;
  hours?: WeekHours | null;
  logo_path?: string | null;
  photo_paths?: string[];
  /** Point on the map (both or neither), set by the admin. */
  latitude?: number | null;
  longitude?: number | null;
  /** More locations (raw column; read it with readBranches in map-area). */
  branches?: unknown;
  /** Set when an admin removed a business that has history (archived). */
  archived_at?: string | null;
  created_at?: string;
};
export type AppNotification = {
  id: string;
  kind: string;
  title: string;
  body: string;
  href: string | null;
  read_at: string | null;
  created_at: string;
};
export type Benefit = {
  id: string;
  business_id: string;
  title: string;
  description: string;
  discount_label: string;
  savings_amount: number | null;
  /** How the saving is worked out (lib/platform/savings.ts); null before
   * December 18, 2026 until an admin sets it. */
  savings_kind?: "amount" | "free" | "price" | "percent" | null;
  regular_price?: number | null;
  special_price?: number | null;
  savings_percent?: number | null;
  savings_cap?: number | null;
  terms: string;
  category: string;
  monthly_limit: number | null;
  valid_from: string | null;
  valid_until: string | null;
  is_active: boolean;
  admin_paused?: boolean;
  /** Set when an admin removed a benefit that drivers already used. */
  archived_at?: string | null;
  created_at?: string;
  rp_businesses: Business;
};
export type Redemption = {
  id: string;
  /** Which benefit was used (Inicio's quick access to the last one). */
  benefit_id?: string;
  benefit_title: string;
  business_name: string;
  savings_amount: number | null;
  redeemed_at: string;
  /** The business's logo today (the app's Actividad). */
  rp_businesses?: { logo_path: string | null } | null;
  /** Set on Actividad: whether the driver already rated this use. */
  rated?: boolean;
};
export type Verification = {
  id: string;
  driver_id: string;
  photo_path: string;
  status: string;
  admin_notes: string | null;
  created_at: string;
};
export type ActionState = {
  error?: string;
  success?: string;
  revisionId?: string;
  submitted?: boolean;
  /** Recompensas: points just exchanged for free days (plays the wave). */
  redeemed?: { days: number; until: string };
};
export const platforms: Record<string, string> = {
  uber: "Uber",
  indrive: "inDrive",
  pedidosya: "PedidosYa",
  multiple: "Varias plataformas",
};
export const categories: Record<string, string> = {
  combustible: "Combustible",
  comida: "Comida",
  mantenimiento: "Mantenimiento",
  salud: "Salud",
  otros: "Otros",
};
// Kept in sync by hand with the $15.00/month price shown in
// AuthPage/driver/membership — there is no shared pricing table yet.
export const MEMBERSHIP_PRICE_USD = 15;
export const statuses: Record<string, string> = {
  pending: "Por verificar",
  verified: "Verificado",
  rejected: "Requiere revisión",
  suspended: "Cuenta suspendida",
};
export function money(value: number) {
  return new Intl.NumberFormat("es-PA", {
    style: "currency",
    currency: "USD",
    currencyDisplay: "narrowSymbol",
  }).format(value);
}
export function dateLabel(value: string) {
  return new Intl.DateTimeFormat("es-PA", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "America/Panama",
  }).format(new Date(value));
}
/** "23 dic, 5:13 p. m.": where many things happen the same day. */
export function dateTimeLabel(value: string) {
  return new Intl.DateTimeFormat("es-PA", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Panama",
  }).format(new Date(value));
}
/** A business's two letters, as in the app (mobile/src/lib/format.ts): "Autolavado y Detailing" → "AD". */
export function businessInitials(name: string) {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((w) => /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]/.test(w))
    .filter((w, _, all) => all.length < 3 || !/^(y|e|de|del|la|las|el|los)$/i.test(w));
  if (words.length === 0) return "";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}
export function initials(fullName: string) {
  // Only words that start with a letter: "Estación Vía España [PRUEBA]" → "EE".
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter((w) => /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]/.test(w));
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
