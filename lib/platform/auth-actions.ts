"use server";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import {
  createAuthClient,
  createAuthGatewayClient,
  authConfigured,
} from "./supabase";
import { authLimit, passwordSignIn } from "./login-core";
import {
  checkNewPassword,
  currentPasswordProblem,
  signOutEverywhere,
} from "./self-service";
import { recoveryEmailReady, sendRecoveryEmail } from "./recovery-email";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { emailSchema, firstError, safeNext } from "./validation";
import { rateLimit } from "./data";
import { createAccount } from "./signup-core";
import { verifyTurnstile } from "@/lib/turnstile";
import {
  checkRecoveryToken,
  readRecoveryLink,
  RECOVERY_COOKIE_NAME,
  RECOVERY_LINK_COOKIE,
  RECOVERY_PATH,
} from "@/lib/recovery";
import type { ActionState } from "./types";
import { removeAllPushTokens } from "./push";
function siteUrl() {
  return process.env.SITE_URL || "https://rideperks.app";
}
export async function login(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const email = emailSchema.safeParse(form.get("email"));
  const password = form.get("password");
  if (!email.success || typeof password !== "string" || password.length > 128)
    return { error: "Revisa tu correo y contraseña." };
  if (!authConfigured())
    return { error: "El acceso aún no está habilitado. Intenta más tarde." };
  try {
    await authLimit(email.data);
    const result = await passwordSignIn(
      await createAuthClient(),
      email.data,
      password,
      form.get("audience") === "business" ? "business" : "driver",
    );
    if ("error" in result) return { error: result.error };
  } catch (e) {
    return {
      error:
        e instanceof Error
          ? e.message
          : "No pudimos conectar. Intenta nuevamente.",
    };
  }
  redirect(safeNext(form.get("next")));
}
// Account rules live in signup-core (shared with the phone app). The web
// adds its Turnstile check and signs the new account in with cookies.
async function registerAccount(
  form: FormData,
  audience: "driver" | "business",
): Promise<ActionState> {
  try {
    const created = await createAccount(
      Object.fromEntries(form),
      audience,
      () => verifyTurnstile(form.get("cf-turnstile-response")),
    );
    if ("error" in created) return { error: created.error };
    const auth = await createAuthClient();
    const signed = await auth.auth.signInWithPassword({
      email: created.email,
      password: created.password,
    });
    if (signed.error)
      return {
        success:
          "Tu cuenta está creada. Ya puedes iniciar sesión con tu correo y contraseña.",
      };
  } catch (e) {
    return {
      error:
        e instanceof Error
          ? e.message
          : "No pudimos conectar. Intenta nuevamente.",
    };
  }
  redirect(audience === "business" ? "/business" : "/driver/dashboard");
}
export async function signup(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  return registerAccount(form, "driver");
}
export async function signupBusiness(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  return registerAccount(form, "business");
}
export async function recover(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const parsed = emailSchema.safeParse(form.get("email"));
  if (!parsed.success) return { error: firstError(parsed.error) };
  if (!authConfigured()) return { error: "El acceso aún no está habilitado." };
  try {
    await authLimit(parsed.data);
    // Nobody can fill someone else's inbox: three emails every ten minutes.
    await rateLimit(
      "recover:" + createHash("sha256").update(parsed.data).digest("hex"),
      3,
    );
    if (recoveryEmailReady()) {
      after(() =>
        sendRecoveryEmail(parsed.data).catch((e) =>
          console.error("[recovery]", e instanceof Error ? e.message : e),
        ),
      );
    } else {
      const auth = await createAuthClient();
      const { error } = await auth.auth.resetPasswordForEmail(parsed.data, {
        redirectTo: siteUrl() + "/auth/callback?next=/account/password",
      });
      if (error && error.status !== 400)
        return { error: "No pudimos enviar el enlace. Intenta más tarde." };
    }
    return {
      success:
        "Si el correo tiene una cuenta, recibirás un enlace para cambiar tu contraseña.",
    };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No pudimos conectar." };
  }
}
async function signInPath(userId: string) {
  const { data } = await getSupabaseAdmin()
    .from("rp_profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  return data?.role === "business" ? "/business/login" : "/login";
}
// The person came from our recovery email: its one-time token, spent here,
// says whose password it is. No session is needed, so the link works in any
// browser. Returns where to go next, or the message to show.
async function changeWithLink(
  token: string,
  password: string,
): Promise<{ error: string } | { next: string }> {
  await rateLimit(
    "password-link:" + createHash("sha256").update(token).digest("hex"),
    5,
  );
  const store = await cookies();
  const forget = () =>
    store.delete({ name: RECOVERY_LINK_COOKIE, path: RECOVERY_PATH });
  const { data, error } = await (
    await createAuthGatewayClient()
  ).auth.verifyOtp({ token_hash: token, type: "recovery" });
  // Supabase busy or unreachable: the link is still good, so keep it.
  if (error && (!error.status || error.status === 429 || error.status >= 500))
    return { error: "No pudimos conectar. Intenta nuevamente." };
  forget();
  if (error || !data.user || !data.session)
    return { next: "/recover?error=expired" };
  const changed = await getSupabaseAdmin().auth.admin.updateUserById(
    data.user.id,
    { password },
  );
  await signOutEverywhere(data.session.access_token);
  if (!changed.error) await removeAllPushTokens(data.user.id);
  if (changed.error)
    return {
      error:
        "No pudimos cambiar la contraseña. Solicita un nuevo enlace de recuperación.",
    };
  // This browser may be signed in to that same account.
  const here = await createAuthClient();
  const { data: own } = await here.auth.getClaims();
  if (own?.claims?.sub === data.user.id)
    await here.auth.signOut({ scope: "local" }).catch(() => undefined);
  return { next: (await signInPath(data.user.id)) + "?cambio=1" };
}
// Asks for the current password, unless the person just opened the recovery
// email (the signed cookie from /auth/callback, good for one change). On
// success every session of the account ends (this browser and any other
// device) and the person goes to sign in with the new password, with a
// notice (?cambio=1). Same as the app's Contraseña.
export async function changePassword(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const checked = checkNewPassword(
    form.get("password"),
    form.get("confirmation"),
  );
  if ("error" in checked) return { error: checked.error };
  let next: string;
  try {
    const store = await cookies();
    const current = form.get("current");
    const link = readRecoveryLink(store.get(RECOVERY_LINK_COOKIE)?.value);
    if (link && current === null) {
      const done = await changeWithLink(link, checked.password);
      if ("error" in done) return done;
      next = done.next;
    } else {
      const auth = await createAuthClient();
      const {
        data: { user },
      } = await auth.auth.getUser();
      if (!user) return { error: "El enlace venció. Solicita uno nuevo." };
      await rateLimit("password:" + user.id, 5);
      if (
        current !== null ||
        !checkRecoveryToken(store.get(RECOVERY_COOKIE_NAME)?.value, user.id)
      ) {
        const problem = await currentPasswordProblem(user.id, current);
        if (problem) return { error: problem };
      }
      const { error } = await auth.auth.updateUser({
        password: checked.password,
      });
      if (error)
        return {
          error:
            "No pudimos cambiar la contraseña. Solicita un nuevo enlace de recuperación.",
        };
      store.delete({ name: RECOVERY_COOKIE_NAME, path: RECOVERY_PATH });
      next = (await signInPath(user.id)) + "?cambio=1";
      await auth.auth.signOut({ scope: "global" }).catch(() => undefined);
      await removeAllPushTokens(user.id);
    }
  } catch (e) {
    return {
      error:
        e instanceof Error && e.message.startsWith("Demasiados intentos")
          ? e.message
          : "No pudimos conectar. Intenta nuevamente.",
    };
  }
  // redirect() works by throwing, so it stays outside the try.
  redirect(next);
}
export async function logout(form: FormData) {
  const auth = await createAuthClient();
  const { error } = await auth.auth.signOut({ scope: "local" });
  if (error)
    throw new Error("No pudimos cerrar la sesión. Intenta nuevamente.");
  redirect(form.get("audience") === "business" ? "/business/login" : "/login");
}
