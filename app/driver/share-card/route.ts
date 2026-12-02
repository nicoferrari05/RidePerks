import { requireDriver } from "@/lib/platform/data";
import { shareCard } from "@/lib/platform/share-card";

// The web's "Compartir mi ahorro" image (SavingsCard).
export async function GET() {
  return shareCard(await requireDriver());
}
