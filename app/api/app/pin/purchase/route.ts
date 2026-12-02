import { headers } from "next/headers";
import { appOptions, appRoute, readBody } from "@/lib/platform/app-api";
import { setPurchaseAmountWithPin } from "@/lib/platform/counter";
import { pinBusinessFrom } from "@/lib/platform/data";

// After a scan with the business PIN: the optional purchase amount.
export const POST = appRoute(async (request) => {
  const business = await pinBusinessFrom((await headers()).get("x-rp-pin"));
  const body = await readBody(request);
  return setPurchaseAmountWithPin(business, body.token, body.amount);
});

export const OPTIONS = appOptions;
