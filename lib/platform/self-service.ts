import "server-only";
import { createHash } from "node:crypto";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { rateLimit } from "./data";
import { passwordSchema, firstError } from "./validation";
import { closeAccount } from "./account-closure";
import { authConfigured, createAuthGatewayClient } from "./supabase";
import type { ActionState, Profile } from "./types";
import { PASSWORD_CHANGED } from "./password-messages";
import { removeAllPushTokens } from "./push";

// Account self-service rules shared by the web forms (auth-actions,
// app-actions) and the phone app (/api/app/account/*).

/** New password checks: length, then both fields equal. */
export function checkNewPassword(password: unknown, confirmation: unknown) {
  const parsed = passwordSchema.safeParse(password);
  if (!parsed.success) return { error: firstError(parsed.error) };
  if (parsed.data !== confirmation)
    return { error: "Las contraseñas no coinciden." };
  return { password: parsed.data };
}

// After a new password every session of the account is closed (this
// browser or phone included, and any other device), and the person signs
// in again with it: the user's request after trying the recovery email on
// December 15, 2026, which left them signed in. Access tokens already
// handed out still work until they expire (up to an hour); they can't be
// renewed.
export { PASSWORD_CHANGED };

/** Ends every session of the account that owns this access token. */
export async function signOutEverywhere(accessToken: string | null) {
  if (!accessToken) return;
  try {
    await getSupabaseAdmin().auth.admin.signOut(accessToken, "global");
  } catch {
    /* The password is already changed; the app forgets its tokens anyway. */
  }
}

/**
 * Checks the password of an account that is already signed in, without
 * touching any session. Null when it is right; otherwise the message to
 * show. Callers rate-limit it.
 */
export async function passwordMismatch(
  userId: string,
  password: unknown,
  messages = {
    empty: "Escribe tu contraseña.",
    wrong: "La contraseña no es correcta.",
  },
) {
  if (typeof password !== "string" || !password || password.length > 128)
    return messages.empty;
  const user = await getSupabaseAdmin().auth.admin.getUserById(userId);
  const email = user.data.user?.email;
  if (!email) return "No pudimos confirmar tu cuenta.";
  const check = await createAuthGatewayClient();
  const signed = await check.auth.signInWithPassword({ email, password });
  if (signed.error)
    return signed.error.code === "invalid_credentials"
      ? messages.wrong
      : "No pudimos comprobar tu contraseña. Intenta nuevamente.";
  await check.auth.signOut({ scope: "local" });
  return null;
}

/** The current password, asked before setting a new one. */
export function currentPasswordProblem(userId: string, current: unknown) {
  return passwordMismatch(userId, current, {
    empty: "Escribe tu contraseña actual.",
    wrong: "La contraseña actual no es correcta.",
  });
}

/**
 * The app's Contraseña: the signed-in person sets a new password. Asks for
 * the current one so a borrowed, unlocked phone can't take the account.
 */
export async function setOwnPassword(
  profile: Profile,
  current: unknown,
  password: unknown,
  confirmation: unknown,
  accessToken: string | null,
): Promise<ActionState> {
  const checked = checkNewPassword(password, confirmation);
  if ("error" in checked) return { error: checked.error };
  try {
    await rateLimit("password:" + profile.id, 5);
    const problem = await currentPasswordProblem(profile.id, current);
    if (problem) return { error: problem };
    const { error } = await getSupabaseAdmin().auth.admin.updateUserById(
      profile.id,
      { password: checked.password },
    );
    if (error)
      return { error: "No pudimos cambiar la contraseña. Intenta nuevamente." };
    await signOutEverywhere(accessToken);
    // A lost phone must stop showing notices too; signing in turns them on again.
    await removeAllPushTokens(profile.id);
    return { success: PASSWORD_CHANGED };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "No pudimos conectar. Intenta nuevamente.",
    };
  }
}

/**
 * Self-service account deletion. Asks for the password again so a
 * borrowed, unlocked phone can't delete the account. On success the login
 * is banned and personal data erased (closeAccount).
 */
export async function closeOwnAccount(
  profile: Profile,
  password: unknown,
  confirmed: boolean,
): Promise<ActionState> {
  if (!confirmed)
    return { error: "Confirma que entiendes que no se puede deshacer." };
  if (!password) return { error: "Escribe tu contraseña." };
  if (!authConfigured())
    return { error: "No pudimos conectar. Intenta más tarde." };
  try {
    await rateLimit(
      "delete-account:" + createHash("sha256").update(profile.id).digest("hex"),
      5,
      3600,
    );
    const problem = await passwordMismatch(profile.id, password);
    if (problem) return { error: problem };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No pudimos conectar." };
  }
  const result = await closeAccount(
    profile.id,
    "Eliminada por la persona desde la app.",
  );
  if ("error" in result) return { error: result.error };
  return { success: "Tu cuenta fue eliminada." };
}
