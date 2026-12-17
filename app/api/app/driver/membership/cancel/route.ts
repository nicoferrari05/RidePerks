import {
  appOptions,
  appRoute,
  requireAppProfile,
} from "@/lib/platform/app-api";
import { cancelPendingPayment } from "@/lib/payments/membership";

// Cancels the driver's payment still waiting for Yappy ("Cancelar este
// pago" in the checkout), so a new one can start.
export const POST = appRoute(async () => {
  const p = await requireAppProfile("driver");
  await cancelPendingPayment(p);
  return { ok: true };
});

export const OPTIONS = appOptions;
