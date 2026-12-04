import {
  AppError,
  appOptions,
  appRoute,
  readBody,
  requireAppProfile,
  runAction,
} from "@/lib/platform/app-api";
import {
  EARN_RULES,
  REASONS,
  REDEEM_OPTIONS,
  rewardsData,
} from "@/lib/platform/rewards";
import {
  addReferralCode,
  redeemPoints,
  setRankingVisibility,
} from "@/lib/platform/rewards-actions";

// Recompensas: the same data and actions as /driver/rewards.
export const GET = appRoute(async () => {
  const p = await requireAppProfile("driver");
  return {
    ...(await rewardsData(p)),
    redeem_options: REDEEM_OPTIONS,
    earn_rules: EARN_RULES,
    reasons: REASONS,
  };
});

export const POST = appRoute(async (request) => {
  await requireAppProfile("driver");
  const body = await readBody(request);
  const result =
    body.action === "redeem"
      ? await runAction(redeemPoints, { days: body.days })
      : body.action === "ranking"
        ? await runAction(setRankingVisibility, { show: body.show === true ? "true" : "false" })
        : body.action === "code"
          ? await runAction(addReferralCode, { code: body.code })
          : null;
  if (!result) throw new AppError("Solicitud inválida.");
  return { message: result.success, redeemed: result.redeemed ?? null };
});

export const OPTIONS = appOptions;
