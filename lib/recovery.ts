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
