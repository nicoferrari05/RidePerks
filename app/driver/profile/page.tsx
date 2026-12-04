import { requireDriver, unreadNotifications } from "@/lib/platform/data";
import { membershipLabel } from "@/lib/platform/driver-screens";
import { pointsBalance } from "@/lib/platform/rewards";
import { driverTier, tierLabel, tierNextLabel } from "@/lib/platform/tiers";
import { AccountView } from "@/components/platform/driver/views";
export const metadata = { title: "Cuenta · RidePerks" };
export default async function Page() {
  const p = await requireDriver();
  const [membership, unread, points, tier] = await Promise.all([
    membershipLabel(p),
    unreadNotifications(p.id),
    pointsBalance(p.id),
    driverTier(p.id),
  ]);
  return (
    <AccountView
      profile={p}
      membership={membership}
      unread={unread}
      points={points}
      tier={tier ? { label: tierLabel(tier), next: tierNextLabel(tier) } : null}
    />
  );
}
