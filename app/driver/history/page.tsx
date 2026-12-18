import { requireDriver, getRatedRedemptions, getTotalSavings } from "@/lib/platform/data";
import { HistoryView } from "@/components/platform/driver/views";
export const metadata = { title: "Actividad · RidePerks" };
export default async function Page() {
  const p = await requireDriver();
  const [rows, total] = await Promise.all([getRatedRedemptions(p.id), getTotalSavings(p.id)]);
  return <HistoryView rows={rows} total={total} now={new Date().getTime()} />;
}
