import { authConfigured, createAuthGatewayClient } from "@/lib/platform/supabase";
import {
  AppError,
  appOptions,
  appRoute,
  readBody,
} from "@/lib/platform/app-api";

// Swaps the app's refresh token for a fresh session. Supabase rotates the
// refresh token each time; a closed account's login is banned, so its
// session can't be renewed.
export const POST = appRoute(async (request) => {
  const body = await readBody(request);
  const token = body.refresh_token;
  if (typeof token !== "string" || !token || token.length > 512)
    throw new AppError("Inicia sesión de nuevo.", 401);
  if (!authConfigured())
    throw new AppError("El acceso aún no está habilitado. Intenta más tarde.", 503);
  const { data, error } = await (await createAuthGatewayClient()).auth.refreshSession({
    refresh_token: token,
  });
  // The app signs the person out on a 401, so only a token Supabase
  // rejected gets one. Busy (429), down (5xx) or unreachable (no status):
  // 503, and the app keeps the session and tries again later (load test,
  // December 18, 2026: a busy moment used to sign drivers out).
  const status = (error as { status?: number } | null)?.status;
  if (error && (!status || status === 429 || status >= 500))
    throw new AppError("Mucha gente está usando RidePerks ahora. Intenta en un momento.", 503);
  if (error || !data.session) throw new AppError("Inicia sesión de nuevo.", 401);
  return {
    session: {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at,
    },
  };
});

export const OPTIONS = appOptions;
