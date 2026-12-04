import {
  AppError,
  appOptions,
  appRoute,
  readBody,
  requireAppProfile,
} from "@/lib/platform/app-api";
import { startPayment } from "@/lib/payments/membership";
import { appPaymentsAllowed } from "@/lib/payments/app-payments";

// Starts a Yappy payment: Yappy sends the request to the driver's Yappy app
// and confirms it to /api/payments/yappy/ipn, exactly as from the web.
export const POST = appRoute(async (request) => {
  const p = await requireAppProfile("driver");
  const body = await readBody(request);
  // Plan B for the App Store (#45): apps send their platform.
  if (!appPaymentsAllowed(body.platform))
    throw new AppError("El pago no está disponible en esta app.", 403);
  const { orderId } = await startPayment(p, body);
  return { order_id: orderId };
});

export const OPTIONS = appOptions;
