import { requireDriver, unreadNotifications } from "@/lib/platform/data";
import { membershipLabel } from "@/lib/platform/driver-screens";
import { pointsBalance } from "@/lib/platform/rewards";
import { AccountView } from "@/components/platform/driver/views";
export const metadata = { title: "Cuenta · RidePerks" };
export default async function Page() {
  const p = await requireDriver();
  const [membership, unread, points] = await Promise.all([
    membershipLabel(p),
    unreadNotifications(p.id),
    pointsBalance(p.id),
  ]);
  return (
    <AccountView
      profile={p}
      membership={membership}
      unread={unread}
      points={points}
    />
  );
}
