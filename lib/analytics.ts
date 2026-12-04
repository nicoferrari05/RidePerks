import "server-only";
import { after } from "next/server";

// Funnel analytics with PostHog (#28, decided December 4, 2026). Off until
// NEXT_PUBLIC_POSTHOG_KEY is set. The browser side (public pages only, no
// cookies) is in components/Analytics.tsx.
//
// Server events carry the account's internal id and a few plain facts (role,
// plan). Never a name, email, phone, photo, business detail or code.
//
// Funnel steps: signed_up → verification_sent → driver_verified →
// membership_paid (renewal: true|false) → benefit_used (first: true|false).

export const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY || "";
/** "us" (default) or "eu": where the PostHog project lives. */
export const POSTHOG_REGION =
  process.env.NEXT_PUBLIC_POSTHOG_REGION === "eu" ? "eu" : "us";
const INGEST = "https://" + POSTHOG_REGION + ".i.posthog.com";

type Props = Record<string, string | number | boolean | null>;

async function send(event: string, distinctId: string, properties: Props) {
  try {
    const res = await fetch(INGEST + "/i/v0/e/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: POSTHOG_KEY,
        event,
        distinct_id: distinctId,
        timestamp: new Date().toISOString(),
        properties: { ...properties, $lib: "rideperks-server" },
      }),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) console.error("[analytics]", event, res.status);
  } catch (e) {
    console.error("[analytics]", event, e instanceof Error ? e.message : e);
  }
}

/**
 * Like track, but works out the step after the response is sent (for steps
 * that need a lookup, so the person never waits for it). `find` returns
 * null to skip.
 */
export function trackLater(
  find: () => Promise<[event: string, accountId: string, properties?: Props] | null>,
) {
  if (!POSTHOG_KEY) return;
  const run = async () => {
    try {
      const step = await find();
      if (step) await send(step[0], step[1], step[2] || {});
    } catch (e) {
      console.error("[analytics]", e instanceof Error ? e.message : e);
    }
  };
  try {
    after(run);
  } catch {
    void run();
  }
}

/**
 * Records a funnel step after the response is sent. Never throws and never
 * delays the person; does nothing while PostHog isn't configured.
 */
export function track(event: string, accountId: string, properties: Props = {}) {
  if (!POSTHOG_KEY || !accountId) return;
  try {
    after(() => send(event, accountId, properties));
  } catch {
    // Outside a request (a script): send now.
    void send(event, accountId, properties);
  }
}
