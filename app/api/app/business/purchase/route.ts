import { appOptions, appRoute, readBody } from "@/lib/platform/app-api";
import { currentProfile } from "@/lib/platform/data";
import { setPurchaseAmount } from "@/lib/platform/counter";

// Escanear, after confirming: the optional purchase amount.
export const POST = appRoute(async (request) => {
  const profile = await currentProfile();
  const body = await readBody(request);
  return setPurchaseAmount(profile, body.token, body.amount);
});

export const OPTIONS = appOptions;
