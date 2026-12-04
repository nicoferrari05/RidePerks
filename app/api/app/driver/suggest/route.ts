import {
  appOptions,
  appRoute,
  readBody,
  requireAppProfile,
  runAction,
} from "@/lib/platform/app-api";
import { suggestBusiness } from "@/lib/platform/support-actions";

// "¿Falta un comercio?" (#12): the web's own suggestBusiness.
export const POST = appRoute(async (request) => {
  await requireAppProfile("driver");
  const body = await readBody(request);
  const result = await runAction(suggestBusiness, {
    name: body.name,
    area: body.area,
    note: body.note,
  });
  return { message: result.success };
});

export const OPTIONS = appOptions;
