import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { parseBearer } from "./bearer";
function authEnv() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}
export function authConfigured() {
  return Boolean(authEnv());
}
export async function createAuthClient() {
  const store = await cookies();
  const env = authEnv();
  if (!env) throw new Error("AUTH_NOT_CONFIGURED");
  return createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (values) => {
        try {
          values.forEach(({ name, value, options }) =>
            store.set(name, value, {
              ...options,
              sameSite: "lax",
              httpOnly: true,
              secure: process.env.NODE_ENV === "production",
            }),
          );
        } catch {
          /* Server Component: proxy refreshes cookies. */
        }
      },
    },
  });
}
/** A client that keeps nothing: for the app's tokens and one-off checks. */
export function createStatelessClient() {
  const env = authEnv();
  if (!env) throw new Error("AUTH_NOT_CONFIGURED");
  return createClient(env.url, env.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
/**
 * For Supabase Auth calls our server makes on someone's behalf (the app's
 * sign-in, sign-up and session refresh, the password check). They all leave
 * from Vercel, so without this Supabase would count every driver against
 * Vercel's few IPs: the token endpoint allows 150 requests per 5 minutes
 * per IP (bursts of 30), and a busy moment (100 drivers opening the app
 * at once) would lock everyone out (load test, December 18, 2026).
 *
 * With SUPABASE_SECRET_KEY set (an sb_secret_ key) and "Enable IP address
 * forwarding" on in Supabase → Authentication → Rate Limits, the person's
 * own IP goes in Sb-Forwarded-For, so each driver has their own limit.
 * Vercel sets x-forwarded-for itself, so it can't be faked. Without the
 * key, the plain client as before. Only auth endpoints use this client:
 * a secret key would read every table through PostgREST.
 */
export async function createAuthGatewayClient() {
  const env = authEnv();
  if (!env) throw new Error("AUTH_NOT_CONFIGURED");
  const secret = process.env.SUPABASE_SECRET_KEY;
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!secret?.startsWith("sb_secret_") || !ip) return createStatelessClient();
  return createClient(env.url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "sb-forwarded-for": ip } },
  });
}
/** The access token the phone app sent, if this request came from it. */
export async function appBearerToken() {
  return parseBearer((await headers()).get("authorization"));
}
// Who is signed in, verified locally against the project's signing keys:
// the phone app sends its token in a header, the web keeps it in cookies.
// A request that brings a token is judged by that token alone.
export async function sessionUserId(): Promise<string | null> {
  if (!authConfigured()) return null;
  const token = await appBearerToken();
  const auth = token ? createStatelessClient() : await createAuthClient();
  const { data, error } = await auth.auth.getClaims(token || undefined);
  const id = data?.claims?.sub;
  return error || typeof id !== "string" || !id ? null : id;
}
