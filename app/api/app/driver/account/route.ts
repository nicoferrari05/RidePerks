import {
  appOptions,
  appRoute,
  publicProfile,
  readBody,
  requireAppProfile,
  runAction,
} from "@/lib/platform/app-api";
import { setSummaryEmail } from "@/lib/platform/app-actions";
import { getTotalSavings, unreadNotifications } from "@/lib/platform/data";
import { membershipAccess } from "@/lib/platform/driver-screens";
import { milestones } from "@/lib/platform/milestones";
import { pointsBalance } from "@/lib/platform/rewards";
import { driverTier, tierLabel, tierNextLabel } from "@/lib/platform/tiers";

// Cuenta: the same values as /driver/profile.
export const GET = appRoute(async () => {
  const p = await requireAppProfile("driver");
  const [access, unread, points, tier, total] = await Promise.all([
    membershipAccess(p),
    unreadNotifications(p.id),
    pointsBalance(p.id),
    driverTier(p.id),
    getTotalSavings(p.id),
  ]);
  return {
    profile: publicProfile(p),
    membership: access.label,
    // The membership card and "Logros" (December 22, 2026); older apps
    // ignore them.
    card: { active: access.active, until: access.until, ended: access.ended },
    total,
    milestones: milestones(total),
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
