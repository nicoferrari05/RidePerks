import {
  AppError,
  appOptions,
  appRoute,
  readBody,
  requireAppProfile,
} from "@/lib/platform/app-api";
import { setOwnPassword } from "@/lib/platform/self-service";
import { appBearerToken } from "@/lib/platform/supabase";

// Contraseña: same rules and messages as the web form. On success every
// session of the account ends; the app signs out and shows the message on
// its sign-in screen.
export const POST = appRoute(async (request) => {
  const p = await requireAppProfile();
  const body = await readBody(request);
  const result = await setOwnPassword(
    p,
    body.current,
    body.password,
    body.confirmation,
    await appBearerToken(),
  );
  if (result.error) throw new AppError(result.error);
  return { message: result.success };
});

export const OPTIONS = appOptions;
