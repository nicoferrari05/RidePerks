import { appOptions, requireAppProfile } from "@/lib/platform/app-api";
import { shareCard } from "@/lib/platform/share-card";

// The app's "Compartir mi ahorro" image: same as /driver/share-card. A PNG,
// not JSON, so it skips appRoute; errors answer 401 like the rest.
export async function GET() {
  let profile;
  try {
    profile = await requireAppProfile("driver");
  } catch {
    return Response.json({ error: "Inicia sesión de nuevo." }, { status: 401 });
  }
  try {
    return await shareCard(profile);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Intenta más tarde.";
    return Response.json({ error: message }, { status: message.startsWith("Demasiados") ? 429 : 500 });
  }
}

export const OPTIONS = appOptions;
