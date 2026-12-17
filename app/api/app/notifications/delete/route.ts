import { appOptions, appRoute, readBody, requireAppProfile } from "@/lib/platform/app-api";
import { deleteNotification } from "@/lib/platform/app-actions";

// Swiping a notification away in the app (December 17, 2026): deletes that
// one, only if it is the signed-in person's own.
export const POST = appRoute(async (request) => {
  await requireAppProfile();
  const body = await readBody(request);
  const deleted = await deleteNotification(String(body.id || ""));
  return { ok: true, deleted };
});

export const OPTIONS = appOptions;
