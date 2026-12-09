import { AppError, appOptions, appRoute, readBody, requireAppProfile, tooMany } from "@/lib/platform/app-api";
import { rateLimit } from "@/lib/platform/data";
import { removePushToken, savePushToken } from "@/lib/platform/push";

// The phone's push token: saved after the person allows notifications (and
// on every launch, to keep it fresh), removed on sign-out.
// Body: { token, platform: "ios" | "android", app: "driver" | "business" }
// or { token, remove: true }.
export const POST = appRoute(async (request) => {
  const profile = await requireAppProfile();
  const body = await readBody(request);
  if (body.remove === true) {
    await removePushToken(profile.id, body.token);
    return { ok: true };
  }
  if (body.app !== profile.role) throw new AppError("Esta cuenta no corresponde a esta app.", 403);
  // Saved on every launch: a few dozen an hour is far more than a person needs.
  await rateLimit("push:" + profile.id, 30, 3600).catch(tooMany);
  if (!(await savePushToken(profile.id, { token: body.token, platform: body.platform, app: body.app })))
    throw new AppError("No pudimos activar las notificaciones.");
  return { ok: true };
});

export const OPTIONS = appOptions;
