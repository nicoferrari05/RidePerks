import { createHmac, timingSafeEqual } from "node:crypto";

// Signed "stop sending me the monthly summary" links. The key is
// ADMIN_SESSION_SECRET (like business PINs): rotating it only makes old
// links stop working; the setting in Cuenta still works.

function secret() {
  const value = process.env.ADMIN_SESSION_SECRET;
  if (!value || value.length < 32)
    throw new Error("Configura ADMIN_SESSION_SECRET con al menos 32 caracteres.");
  return value;
}

export function unsubscribeToken(userId: string) {
  return createHmac("sha256", secret())
    .update("rp-summary-unsubscribe-v1:" + userId)
    .digest("base64url");
}

export function checkUnsubscribe(userId: unknown, token: unknown) {
  if (typeof userId !== "string" || typeof token !== "string") return false;
  if (!/^[0-9a-f-]{36}$/i.test(userId) || token.length > 100) return false;
  const expected = Buffer.from(unsubscribeToken(userId));
  const sent = Buffer.from(token);
  return sent.length === expected.length && timingSafeEqual(sent, expected);
}

/** The page link (in the email text) and the one-click POST endpoint. */
export function unsubscribeUrls(site: string, userId: string) {
  const query =
    "?u=" + encodeURIComponent(userId) + "&t=" + encodeURIComponent(unsubscribeToken(userId));
  return { page: site + "/unsubscribe" + query, oneClick: site + "/api/email/unsubscribe" + query };
}
