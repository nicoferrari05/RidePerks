import {
  appOptions,
  appRoute,
  readBody,
  requireAppProfile,
  runAction,
} from "@/lib/platform/app-api";
import { setPaidAmount } from "@/lib/platform/app-actions";

// "¿Cuánto pagaste?" for a percentage benefit: the web's own setPaidAmount.
export const POST = appRoute(async (request) => {
  await requireAppProfile("driver");
  const body = await readBody(request);
  const result = await runAction(setPaidAmount, {
    id: typeof body.id === "string" ? body.id : "",
    amount: typeof body.amount === "number" || typeof body.amount === "string" ? String(body.amount) : "",
  });
  return { message: result.success, savings: result.savings ?? null };
});

export const OPTIONS = appOptions;
