import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { rateLimit } from "./data";
import { withoutEdges } from "./pasted-password";

// Sign-in rules shared by the web (auth-actions, cookie session) and the
// phone app (/api/app/auth/login, token session). Kept out of the
// "use server" files on purpose: an export there becomes a public action.

export type Audience = "driver" | "business";

export const BUSY =
  "Mucha gente está entrando ahora mismo. Intenta de nuevo en un minuto.";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");

export async function authLimit(email: string) {
  const account = email.toLowerCase();
  const ip =
    (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  // 100 per IP per 10 minutes (was 30 until December 18, 2026): a sign-up
  // day on one Wi-Fi, or a carrier sharing one public IP among many phones
  // (CGNAT), put dozens of drivers behind one address; the load test saw
  // half of 60 refused. Guessing one account's password is still held to
  // 10 tries from each address, and to 30 from all of them together. Until
  // December 22, 2026 the 10 were for the account alone, so anyone who knew
  // an email could keep its owner out by failing on purpose; an address that
  // used up its own tries no longer counts against the account.
  await Promise.all([
    rateLimit("auth-ip:" + hash(ip), 100),
    rateLimit("auth-email-ip:" + hash(account + "|" + ip), 10),
  ]);
  await rateLimit("auth-email:" + hash(account), 30);
}

/**
 * Signs in with email and password and checks the account type matches the
 * tab the person chose (Conductor / Comercio). On any mismatch the new
 * session is closed again, so nothing is left signed in.
 */
export async function passwordSignIn(
  auth: SupabaseClient,
  email: string,
  password: string,
  audience: Audience,
  /** The phone apps: one app per kind of account, so name the other app. */
  separateApps = false,
): Promise<{ error: string; busy?: boolean } | { session: Session; userId: string }> {
  let answer = await auth.auth.signInWithPassword({ email, password });
  const pasted = withoutEdges(password);
  if (answer.error?.status === 400 && pasted)
    answer = await auth.auth.signInWithPassword({ email, password: pasted });
  const { data, error } = answer;
  // Supabase busy or unreachable is not a wrong password: say so, or
  // people start resetting a password that was right.
  if (error && (!error.status || error.status === 429 || error.status >= 500))
    return { error: BUSY, busy: true };
  if (error || !data.session || !data.user)
    return {
      error: "No pudimos iniciar sesión. Revisa tu correo y contraseña.",
    };
  const profile = await getSupabaseAdmin()
    .from("rp_profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();
  if (!profile.data || profile.error) {
    await auth.auth.signOut({ scope: "local" });
    return { error: "No pudimos cargar tu cuenta. Intenta nuevamente." };
  }
  if (profile.data.role !== audience) {
    await auth.auth.signOut({ scope: "local" });
    return {
      error: separateApps
        ? profile.data.role === "business"
          ? "Esta cuenta es de comercio. Entra con la app RidePerks Comercios."
          : "Esta cuenta es de conductor. Entra con la app RidePerks."
        : profile.data.role === "business"
          ? "Esta cuenta es de comercio. Selecciona Comercio para entrar."
          : "Esta cuenta es de conductor. Selecciona Conductor para entrar.",
    };
  }
  return { session: data.session, userId: data.user.id };
}
