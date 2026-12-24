import { createHmac } from "node:crypto";

// The two marks left by someone who paid and closed their account
// (rp_closed_marks): enough to see that a "new" driver isn't joining for the
// first time, and nothing else. Keyed with ADMIN_SESSION_SECRET, so a copy of
// the database can't be used to look for a phone or an email. Rotating the
// secret only makes the old marks useless.

/** One mailbox, however it's written: `a.b+x@gmail.com` is `ab@gmail.com`. */
export function mailbox(email: string) {
  const [name = "", domain = ""] = email.trim().toLowerCase().split("@");
  const plain = name.split("+")[0];
  return domain === "gmail.com" || domain === "googlemail.com"
    ? plain.replace(/\./g, "") + "@gmail.com"
    : plain + "@" + domain;
}

/** The last eight digits, as rp_phone_key does: with or without +507. */
export function phoneKey(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 8 ? digits.slice(-8) : "";
}

export function personMarks(person: { email?: string | null; phone?: string | null }) {
  const secret = process.env.ADMIN_SESSION_SECRET;
  // Never in the way of closing an account or signing up.
  if (!secret || secret.length < 32) {
    console.error("[returning] ADMIN_SESSION_SECRET is missing: no marks made");
    return [];
  }
  const mark = (kind: string, value: string) =>
    createHmac("sha256", secret).update("rp-closed-account-v1:" + kind + ":" + value).digest("hex");
  const phone = phoneKey(person.phone || "");
  return [
    ...(person.email?.includes("@") ? [mark("email", mailbox(person.email))] : []),
    ...(phone ? [mark("phone", phone)] : []),
  ];
}
