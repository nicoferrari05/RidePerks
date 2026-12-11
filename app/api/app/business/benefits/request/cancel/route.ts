import {
  appOptions,
  appRoute,
  readBody,
  requireAppProfile,
  runAction,
} from "@/lib/platform/app-api";
import { cancelBenefitRequest } from "@/lib/platform/business-actions";

// Withdraws a pending pause / reactivation / removal request.
export const POST = appRoute(async (request) => {
  await requireAppProfile("business");
  const body = await readBody(request);
  const result = await runAction(cancelBenefitRequest, { id: body.id });
  return { message: result.success };
});

export const OPTIONS = appOptions;
