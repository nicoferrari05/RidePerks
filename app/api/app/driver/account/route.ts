import {
  appOptions,
  appRoute,
  publicProfile,
  readBody,
  requireAppProfile,
  runAction,
} from "@/lib/platform/app-api";
import { setSummaryEmail } from "@/lib/platform/app-actions";
import { unreadNotifications } from "@/lib/platform/data";
import { membershipLabel } from "@/lib/platform/driver-screens";
import { pointsBalance } from "@/lib/platform/rewards";
import { driverTier, tierLabel, tierNextLabel } from "@/lib/platform/tiers";

// Cuenta: the same values as /driver/profile.
export const GET = appRoute(async () => {
  const p = await requireAppProfile("driver");
  const [membership, unread, points, tier] = await Promise.all([
    membershipLabel(p),
    unreadNotifications(p.id),
    pointsBalance(p.id),
    driverTier(p.id),
  ]);
  return {
    profile: publicProfile(p),
    membership,
    unread,
    points,
    // Seniority badge (#18); null until the first payment.
    tier: tier ? { label: tierLabel(tier), next: tierNextLabel(tier) } : null,
  };
});

// Ajustes: { summary_email: boolean }.
export const POST = appRoute(async (request) => {
  await requireAppProfile("driver");
  const body = await readBody(request);
  const result = await runAction(setSummaryEmail, { on: body.summary_email === true ? "true" : "false" });
  return { message: result.success };
});

export const OPTIONS = appOptions;
