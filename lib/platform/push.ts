import "server-only";
import { after } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-server";

// Push notifications for the phone apps (migration
// 202612050001_push_notifications.sql). The database still writes every
// notification (triggers, announcements, rewards); this sends the ones not
// pushed yet to the phones of their owners through Expo's push service,
// which hands them to Apple and Google.
//
// Every server path that can create a notification calls schedulePush(),
// which sends after the response is out, so nobody waits for it. The daily
// cron also flushes, as a backstop. rp_claim_push marks each notification
// as it hands it out, so a push is never sent twice, and skips anything
// older than an hour.

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const BATCH = 100; // Expo's limit per request.

type Claimed = {
  id: string;
  user_id: string;
  kind: string;
  title: string;
  body: string;
  href: string | null;
};

type Ticket =
  | { status: "ok"; id: string }
  | { status: "error"; message: string; details?: { error?: string } };

/** Sends pending pushes once the current request has answered. */
export function schedulePush() {
  try {
    after(() => flushPush());
  } catch {
    // Outside a request (a script): send now.
    void flushPush();
  }
}

const CLAIM = 500;
/** Rounds per flush: up to 10,000 notifications (an announcement to everyone). */
const MAX_ROUNDS = 20;
/** Ids per query: 100 UUIDs keep the request's address well under limits. */
const IDS_PER_QUERY = 100;

/**
 * Sends every notification still waiting for its push, 500 at a time until
 * none are left (an announcement to every driver can be thousands; one
 * round used to leave the rest unpushed, December 18, 2026). Never throws.
 */
export async function flushPush(): Promise<void> {
  for (let round = 0; round < MAX_ROUNDS; round++) {
    if ((await flushRound()) < CLAIM) return;
  }
}

/** One round; returns how many notifications it claimed. */
async function flushRound(): Promise<number> {
  try {
    const db = getSupabaseAdmin();
    const claimed = await db.rpc("rp_claim_push", { p_limit: CLAIM });
    if (claimed.error) {
      console.error("[push] claim", claimed.error.message);
      return 0;
    }
    const rows = (claimed.data ?? []) as Claimed[];
    if (!rows.length) return 0;

    const users = [...new Set(rows.map((r) => r.user_id))];
    const byUser = new Map<string, string[]>();
    for (let i = 0; i < users.length; i += IDS_PER_QUERY) {
      const tokens = await db
        .from("rp_push_tokens")
        .select("token,user_id")
        .in("user_id", users.slice(i, i + IDS_PER_QUERY));
      if (tokens.error) {
        console.error("[push] tokens", tokens.error.message);
        return rows.length;
      }
      for (const t of tokens.data ?? []) {
        const list = byUser.get(t.user_id) ?? [];
        list.push(t.token);
        byUser.set(t.user_id, list);
      }
    }

    const messages = rows.flatMap((row) =>
      (byUser.get(row.user_id) ?? []).map((to) => ({
        to,
        title: row.title,
        body: row.body || undefined,
        sound: "default" as const,
        priority: "high" as const,
        channelId: "default",
        data: { href: row.href, kind: row.kind, id: row.id },
      })),
    );

    const gone: string[] = [];
    for (let i = 0; i < messages.length; i += BATCH) {
      const chunk = messages.slice(i, i + BATCH);
      const tickets = await send(chunk);
      tickets.forEach((ticket, j) => {
        if (ticket.status === "error") {
          if (ticket.details?.error === "DeviceNotRegistered") gone.push(chunk[j].to);
          else console.error("[push] ticket", ticket.message);
        }
      });
    }
    // The app was removed or notifications were turned off for good.
    for (let i = 0; i < gone.length; i += IDS_PER_QUERY)
      await db.from("rp_push_tokens").delete().in("token", gone.slice(i, i + IDS_PER_QUERY));
    return rows.length;
  } catch (error) {
    console.error("[push]", error);
    return 0;
  }
}

async function send(messages: unknown[]): Promise<Ticket[]> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  // Only needed if "push security" is turned on in the Expo project.
  const token = process.env.EXPO_ACCESS_TOKEN;
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch(EXPO_PUSH_URL, {
    method: "POST",
    headers,
    body: JSON.stringify(messages),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    console.error("[push] expo", response.status, await response.text().catch(() => ""));
    return [];
  }
  const json = (await response.json()) as { data?: Ticket[] };
  return json.data ?? [];
}

const TOKEN = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{8,200}\]$/;

/**
 * Saves this phone's push token for the signed-in account. If the phone
 * belonged to another account before, the token moves to this one.
 */
export async function savePushToken(
  userId: string,
  input: { token: unknown; platform: unknown; app: unknown },
): Promise<boolean> {
  const token = typeof input.token === "string" ? input.token.trim() : "";
  if (!TOKEN.test(token)) return false;
  const platform = input.platform === "android" ? "android" : input.platform === "ios" ? "ios" : null;
  const app = input.app === "business" ? "business" : input.app === "driver" ? "driver" : null;
  if (!platform || !app) return false;
  const { error } = await getSupabaseAdmin()
    .from("rp_push_tokens")
    .upsert(
      { token, user_id: userId, app, platform, last_seen_at: new Date().toISOString() },
      { onConflict: "token" },
    );
  if (error) console.error("[push] save", error.message);
  return !error;
}

/** Forgets this phone's token (sign-out), only if it is this account's. */
export async function removePushToken(userId: string, token: unknown) {
  if (typeof token !== "string" || !TOKEN.test(token.trim())) return;
  await getSupabaseAdmin()
    .from("rp_push_tokens")
    .delete()
    .eq("token", token.trim())
    .eq("user_id", userId);
}

/** Forgets every phone of an account (account closure). */
export async function removeAllPushTokens(userId: string) {
  const { error } = await getSupabaseAdmin().from("rp_push_tokens").delete().eq("user_id", userId);
  return !error;
}
