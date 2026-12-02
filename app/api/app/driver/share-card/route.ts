import { appOptions, requireAppProfile } from "@/lib/platform/app-api";
import { shareCard } from "@/lib/platform/share-card";

// The app's "Compartir mi ahorro" image: same as /driver/share-card. A PNG,
// not JSON, so it skips appRoute; errors answer 401 like the rest.
export async function GET() {
  try {
    return await shareCard(await requireAppProfile("driver"));
  } catch {
    return Response.json({ error: "Inicia sesión de nuevo." }, { status: 401 });
  }
}

export const OPTIONS = appOptions;
