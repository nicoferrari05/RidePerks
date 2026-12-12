import {
  AppError,
  appOptions,
  appRoute,
  readBody,
  requireAppProfile,
} from "@/lib/platform/app-api";
import { joinAsStaff } from "@/lib/platform/staff-invite";

// Unirme como personal: the employee pastes the owner's invitation link in
// the app, instead of opening it on the web.
export const POST = appRoute(async (request) => {
  const p = await requireAppProfile("business");
  const body = await readBody(request);
  const joined = await joinAsStaff(p, body.invite);
  if ("error" in joined) throw new AppError(joined.error);
  return { business_id: joined.id, name: joined.name };
});

export const OPTIONS = appOptions;
