import {
  appOptions,
  appRoute,
  readBody,
  requireAppProfile,
  runAction,
} from "@/lib/platform/app-api";
import { requestBenefitChange } from "@/lib/platform/business-actions";

// Pedir pausar, reactivar o eliminar un beneficio: the web's own
// requestBenefitChange. RidePerks approves it in admin → Revisiones.
export const POST = appRoute(async (request) => {
  await requireAppProfile("business");
  const body = await readBody(request);
  const result = await runAction(requestBenefitChange, {
    id: body.id,
    action: body.action,
  });
  return { message: result.success };
});

export const OPTIONS = appOptions;
