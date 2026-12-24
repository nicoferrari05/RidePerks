import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { removeAllPushTokens } from "./push";
import { likeLiteral } from "./query-safety";
import { personMarks } from "./returning";
import { deletedEmail, isDeletedEmail } from "@/lib/deleted-email";

const PHOTO_BUCKET = "rp-verifications";

// Verification screenshots are only needed while a review is pending: once
// decided (or the account is closed) the private file is deleted.
export async function purgeVerificationPhotos(driverId: string) {
  const db = getSupabaseAdmin();
  const rows = await db
    .from("rp_verifications")
    .select("photo_path")
    .eq("driver_id", driverId)
    .neq("photo_path", "deleted");
  if (rows.error) return false;
  const paths = (rows.data || []).map((r) => r.photo_path as string);
  if (!paths.length) return true;
  const removed = await db.storage.from(PHOTO_BUCKET).remove(paths);
  if (removed.error) return false;
  const marked = await db
    .from("rp_verifications")
    .update({ photo_path: "deleted" })
    .eq("driver_id", driverId)
    .in("photo_path", paths);
  return !marked.error;
}

// Closes an account (an admin acting on a privacy request, or the person
// from Cuenta → Eliminar cuenta): blocks the login and scrubs personal data,
// but never touches redemption/payment history — a business's stats and
// RidePerks' own audit trail have to survive this. See rp_close_profile.
export async function closeAccount(
  id: string,
  reason: string,
): Promise<{ error: string } | { complete: boolean }> {
  const db = getSupabaseAdmin();
  // Block login first: if the profile scrub below fails, the account is
  // merely locked out (recoverable) rather than scrubbed but still usable.
  const ban = await db.auth.admin.updateUserById(id, {
    ban_duration: "876000h",
  });
  if (ban.error)
    return { error: "No pudimos bloquear el inicio de sesión de la cuenta." };
  // Read before anything is erased: whoever has paid leaves two marks, so that
  // coming back with a friend's code doesn't count as a new driver.
  const person = await db.from("rp_profiles").select("phone").eq("id", id).maybeSingle();
  const before = isDeletedEmail(ban.data.user?.email) ? null : ban.data.user?.email;
  const marked = await db.rpc("rp_remember_closed", {
    p_driver: id,
    p_marks: personMarks({ email: before, phone: person.data?.phone }),
  });
  if (marked.error || person.error)
    console.error("[close] marks not kept", (marked.error || person.error)?.message);
  const { error } = await db.rpc("rp_close_profile", {
    p_id: id,
    p_reason: reason,
  });
  if (error)
    return {
      error:
        error.code === "P0001" ? error.message : "No pudimos cerrar la cuenta.",
    };
  // The login keeps its own copy of what was typed at sign-up (name, phone,
  // platform, business). Sending a key as null removes it.
  const login = await db.auth.admin.getUserById(id);
  const typed = Object.keys(login.data.user?.user_metadata || {});
  const wiped = typed.length
    ? await db.auth.admin.updateUserById(id, {
        user_metadata: Object.fromEntries(typed.map((key) => [key, null])),
      })
    : login;
  const forgotten =
    !login.error &&
    !wiped.error &&
    !Object.values(wiped.data.user?.user_metadata || {}).some((v) => v !== null);
  // Beyond the profile row: screenshots, free-text support messages and the
  // waitlist entry all hold personal data. Redemptions/payments stay.
  const photos = await purgeVerificationPhotos(id);
  // A request still waiting would stay in Verificaciones for good, with no
  // picture and nobody to answer.
  const waiting = photos
    ? await db
        .from("rp_verifications")
        .delete()
        .eq("driver_id", id)
        .eq("status", "pending")
        .eq("photo_path", "deleted")
    : null;
  const messages = await db
    .from("rp_support_requests")
    .update({ message: "[Mensaje eliminado por cierre de cuenta]" })
    .eq("driver_id", id);
  const phones = await removeAllPushTokens(id);
  const email = login.data.user?.email;
  let waitlist = true;
  if (email && !isDeletedEmail(email)) {
    const removed = await db.from("waitlist").delete().ilike("email", likeLiteral(email));
    waitlist = !removed.error;
  }
  const address = await forgetEmail(id);
  return {
    complete: forgotten && photos && !waiting?.error && !messages.error && phones && waitlist && address,
  };
}

/**
 * The login's email goes too: it's swapped for a placeholder (the account
 * stays banned), so the address is no longer stored anywhere and can sign
 * up again. The login itself can't be deleted: the profile hangs off it, and
 * payments and uses must keep pointing at that (now nameless) profile.
 */
export async function forgetEmail(id: string) {
  const db = getSupabaseAdmin();
  const login = await db.auth.admin.getUserById(id);
  if (login.error) return false;
  if (isDeletedEmail(login.data.user?.email)) return true;
  const swapped = await db.auth.admin.updateUserById(id, {
    email: deletedEmail(id),
    email_confirm: true,
  });
  return !swapped.error;
}

/** The marks last up to 12 months (the privacy policy says so). */
export async function forgetOldMarks() {
  const { error, count } = await getSupabaseAdmin()
    .from("rp_closed_marks")
    .delete({ count: "exact" })
    .lt("expires_at", new Date().toISOString());
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/** Accounts closed before December 17, 2026 still keep their email: the
 * daily job swaps it, a few at a time. */
export async function forgetClosedEmails(limit = 25) {
  const db = getSupabaseAdmin();
  const closed = await db
    .from("rp_profiles")
    .select("id")
    .not("closed_at", "is", null)
    .order("closed_at", { ascending: true })
    .limit(500);
  if (closed.error) return null;
  let done = 0;
  for (const row of closed.data || []) {
    if (done >= limit) break;
    const login = await db.auth.admin.getUserById(row.id);
    if (login.error || !login.data.user || isDeletedEmail(login.data.user.email)) continue;
    if (await forgetEmail(row.id)) done++;
  }
  return done;
}
