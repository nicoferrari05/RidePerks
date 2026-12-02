import { requireDriver } from "@/lib/platform/data";
import { rewardsData } from "@/lib/platform/rewards";
import { RewardsView } from "@/components/platform/driver/rewards-view";
export const metadata = { title: "Recompensas · RidePerks" };
export default async function Page() {
  const profile = await requireDriver();
  return <RewardsView data={await rewardsData(profile)} />;
}
