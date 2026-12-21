import { createHmac, timingSafeEqual } from "node:crypto";

// Changing a password asks for the current one, except right after opening
// the recovery email: /auth/callback leaves this signed, short-lived cookie,
// tied to that account. It only says "this person just came from the email";
// the session itself is still Supabase's. The key is ADMIN_SESSION_SECRET
// (like business PINs and unsubscribe links), with its own purpose label.
export const RECOVERY_COOKIE_NAME = "rp_recovery";
export const RECOVERY_MAX_AGE = 60 * 30;
/** The only page that gets the cookie. */
export const RECOVERY_PATH = "/account/password";

// The link in our own recovery email carries a one-time token from Supabase.
// Opening it doesn't spend it: mail apps and antivirus open links on their
// own. /auth/callback keeps it in this cookie, out of the address bar, and
// it is spent only when the new password is sent (December 21, 2026).
export const RECOVERY_LINK_COOKIE = "rp_recovery_link";

/** The one-time token of a recovery link, or null if it isn't one. */
export function recoveryLinkToken(
  type: string | null | undefined,
  token: string | null | undefined,
) {
  return type === "recovery" && readRecoveryLink(token) ? (token as string) : null;
}

/** The same check for the value kept in the cookie. */
export function readRecoveryLink(token: string | null | undefined) {
  return token && /^[A-Za-z0-9_-]{20,200}$/.test(token) ? token : null;
}

export const recoveryCookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: RECOVERY_PATH,
  maxAge: RECOVERY_MAX_AGE,
} as const;

function sign(payload: string) {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32)
    throw new Error("Configura ADMIN_SESSION_SECRET con al menos 32 caracteres.");
  return createHmac("sha256", secret)
    .update("rp-password-recovery-v1:" + payload)
    .digest("hex");
}

export function createRecoveryToken(userId: string, now = Date.now()) {
  const payload = userId + "." + (Math.floor(now / 1000) + RECOVERY_MAX_AGE);
  return payload + "." + sign(payload);
}

/** True only for this account, before it expires, and if nobody altered it. */
export function checkRecoveryToken(
  token: string | undefined | null,
  userId: string,
  now = Date.now(),
) {
  if (!token || token.length > 200) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [owner, expires, signature] = parts;
  const seconds = Math.floor(now / 1000);
  if (
    owner !== userId ||
    !/^\d{1,12}$/.test(expires) ||
    Number(expires) <= seconds ||
    Number(expires) > seconds + RECOVERY_MAX_AGE ||
    !/^[0-9a-f]{64}$/.test(signature)
  )
    return false;
  try {
    return timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(sign(owner + "." + expires)),
    );
  } catch {
    return false;
  }
}
