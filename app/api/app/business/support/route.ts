import {
  appOptions,
  appRoute,
  readBody,
  requireAppProfile,
  runAction,
} from "@/lib/platform/app-api";
import { WHATSAPP_NUMBER } from "@/lib/contact";
import { requestBusinessSupport } from "@/lib/platform/support-actions";

// Cuenta → Escríbenos for businesses: the web's own requestBusinessSupport.
// GET (December 23, 2026): the same direct chat drivers already had.
export const GET = appRoute(async () => {
  await requireAppProfile("business");
  return { email: process.env.SUPPORT_EMAIL || null, whatsapp: WHATSAPP_NUMBER };
});

export const POST = appRoute(async (request) => {
  await requireAppProfile("business");
  const body = await readBody(request);
  const result = await runAction(requestBusinessSupport, {
    topic: body.topic,
    message: body.message,
  });
  return { message: result.success };
});

export const OPTIONS = appOptions;
