import "server-only";
import { YAPPY_API, PLANS, type PlanId } from "./yappy-protocol";
export function yappyConfig() {
  const merchantId = process.env.YAPPY_MERCHANT_ID;
  const secret = process.env.YAPPY_SECRET_KEY;
  const domain = process.env.YAPPY_DOMAIN;
  if (process.env.YAPPY_ENABLED !== "true" || !merchantId || !secret || !domain)
    return null;
  if (!["https://rideperks.app", "https://www.rideperks.app"].includes(domain))
    return null;
  return { merchantId, secret, domain };
}
async function call(path: string, body: object, token?: string) {
  const response = await fetch(YAPPY_API + path, {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: token } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json();
  if (response.ok && data?.status?.code === "0000" && data.body)
    return data.body;
  // An error of the server itself, without Yappy's own code, says nothing
  // about the payment: the request may have gone out.
  if (response.status >= 500 && !data?.status?.code)
    throw new Error("Yappy respondió " + response.status + ".");
  throw new YappyRefused();
}
/**
 * Yappy couldn't be asked: its first step failed, before any payment request
 * existed. Nobody can be charged, so the order can close at once.
 */
export class YappyUnavailable extends Error {}
/**
 * Yappy answered and said no (an unknown number, for instance): no payment
 * request exists, so the order can close at once. A timeout or an
 * unreadable answer is not this: Yappy may still have sent the request.
 */
export class YappyRefused extends Error {
  constructor() {
    super(
      "Yappy no pudo procesar la solicitud. Revisa el estado antes de volver a pagar.",
    );
  }
}
export async function createYappyPayment(
  orderId: string,
  phone: string,
  plan: PlanId,
) {
  const config = yappyConfig();
  if (!config) throw new Error("El pago con Yappy aún no está habilitado.");
  let session;
  try {
    session = await call("/payments/validate/merchant", {
      merchantId: config.merchantId,
      urlDomain: config.domain,
    });
  } catch (e) {
    throw new YappyUnavailable("Yappy no validó el comercio.", { cause: e });
  }
  if (
    typeof session.token !== "string" ||
    !Number.isFinite(Number(session.epochTime))
  )
    throw new YappyUnavailable("Yappy no validó el comercio.");
  const result = await call(
    "/payments/payment-wc",
    {
      merchantId: config.merchantId,
      orderId,
      domain: config.domain,
      paymentDate: session.epochTime,
      aliasYappy: phone,
      ipnUrl: config.domain + "/api/payments/yappy/ipn",
      discount: "0.00",
      taxes: "0.00",
      subtotal: PLANS[plan].amount,
      total: PLANS[plan].amount,
    },
    session.token,
  );
  if (
    ![result.token, result.documentName, result.transactionId].every(
      (v) => typeof v === "string" && v.length > 0,
    )
  )
    throw new Error(
      "La respuesta de Yappy no está completa. Revisa el estado antes de volver a pagar.",
    );
  return {
    token: result.token as string,
    documentName: result.documentName as string,
    transactionId: result.transactionId as string,
  };
}
