import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import { isScreenData } from "./answer";

// Bad signal (#9): the driver's last screens (Inicio, Beneficios, Comercios,
// Actividad, Cuenta and the benefits they opened) are kept in a file in the
// app's own storage, so the app opens with them even without internet and
// shows the last list instead of an error. One account at a time: the file
// names its owner, and signing out or closing the account deletes it.
// Nothing here can make a code: generating one always asks the server.

const NAME = "rp-saved-screens.json";
// Beneficios asks for its first page (?limit=20); a search or a filter adds
// more to the address and isn't kept.
const KEEP =
  /^\/api\/app\/driver\/(home|benefits(\?limit=\d+)?|directory|history|account|benefits\/[0-9a-f-]{36})$/;
const MAX_ENTRIES = 30;

export type Saved<P> = { user: string; profile: P; entries: [string, unknown][] };

let owner: string | null = null;
let profile: unknown = null;
const entries = new Map<string, unknown>();
let timer: ReturnType<typeof setTimeout> | null = null;

const web = Platform.OS === "web";

function file() {
  return new File(Paths.document, NAME);
}

async function readText() {
  if (web) return globalThis.localStorage?.getItem(NAME) ?? null;
  const f = file();
  return f.exists ? f.text() : null;
}

async function writeText(text: string) {
  if (web) return globalThis.localStorage?.setItem(NAME, text);
  const f = file();
  if (!f.exists) f.create();
  await f.write(text);
}

/** What was saved; with userId, only if it belongs to that account. */
export async function readSaved<P>(userId?: string): Promise<Saved<P> | null> {
  try {
    const text = await readText();
    if (!text) return null;
    const saved = JSON.parse(text) as Saved<P>;
    if (!saved?.user || !Array.isArray(saved.entries)) return null;
    if (userId && saved.user !== userId) {
      await forgetSaved();
      return null;
    }
    // A phone may still hold an answer that an older version kept cut.
    saved.entries = saved.entries.filter(([, data]) => isScreenData(data));
    return saved;
  } catch {
    return null;
  }
}

/** From now on, keep this account's screens. */
export function startSaving(userId: string, current: unknown, restored: [string, unknown][] = []) {
  if (owner !== userId) entries.clear();
  owner = userId;
  profile = current;
  for (const [path, data] of restored) if (KEEP.test(path)) entries.set(path, data);
}

export function remember(path: string, data: unknown) {
  if (!owner || !KEEP.test(path) || !isScreenData(data)) return;
  entries.delete(path);
  entries.set(path, data);
  while (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value!);
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    if (!owner) return;
    const saved: Saved<unknown> = { user: owner, profile, entries: [...entries] };
    writeText(JSON.stringify(saved)).catch(() => {});
  }, 1500);
}

export async function forgetSaved() {
  owner = null;
  profile = null;
  entries.clear();
  if (timer) clearTimeout(timer);
  timer = null;
  try {
    if (web) globalThis.localStorage?.removeItem(NAME);
    else {
      const f = file();
      if (f.exists) f.delete();
    }
  } catch {
    /* Nothing saved, or already gone. */
  }
}
