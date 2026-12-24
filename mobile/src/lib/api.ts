import { OFFLINE, UNSURE, parseAnswer } from "./answer";
import { apiBaseUrl } from "./config";
import { setOffline } from "./connectivity";
import {
  DEVICE_KEYS,
  clearTokens,
  readTokens,
  readValue,
  writeTokens,
  writeValue,
  type Tokens,
} from "./tokens-store";

// Every call to the backend goes through here: it adds the session token,
// renews it shortly before it expires (or once after a 401), and turns
// failures into ApiError with the server's own message in Spanish.

export class ApiError extends Error {
  constructor(
    message: string,
    /** HTTP status; 0 when the server could not be reached. */
    readonly status: number,
  ) {
    super(message);
  }
}

const TIMEOUT_MS = 15000;

let cached: Tokens | null | undefined;
let business: string | null | undefined;
let pinSession: string | null | undefined;

/** The business chosen in Cuenta (people who run more than one). */
export async function chooseBusiness(id: string | null) {
  business = id;
  await writeValue(DEVICE_KEYS.business, id);
}

export async function currentPinSession() {
  if (pinSession === undefined) pinSession = await readValue(DEVICE_KEYS.pin);
  return pinSession;
}

export async function savePinSession(value: string | null) {
  pinSession = value;
  await writeValue(DEVICE_KEYS.pin, value);
}
let refreshing: Promise<Tokens | null> | null = null;
const signedOutListeners = new Set<() => void>();

/** Called when the saved session stops working (expired or revoked). */
export function onSessionLost(listener: () => void) {
  signedOutListeners.add(listener);
  return () => {
    signedOutListeners.delete(listener);
  };
}

export async function currentTokens() {
  if (cached === undefined) cached = await readTokens();
  return cached;
}

export async function saveSession(tokens: Tokens) {
  cached = tokens;
  await writeTokens(tokens);
}

export async function forgetSession() {
  cached = null;
  await clearTokens();
  await chooseBusiness(null);
}

type Answer = { ok: boolean; status: number; data: Record<string, unknown> };

/**
 * One call, with the whole answer read inside the time limit: the headers
 * arrive first, and a connection that dies after them used to hang or pass
 * for an empty answer. A 200 that arrives cut is a failed call.
 */
async function request(path: string, init: RequestInit, timeoutMs = TIMEOUT_MS): Promise<Answer> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let answered = false;
  try {
    const response = await fetch(apiBaseUrl() + path, { ...init, signal: controller.signal });
    answered = response.ok;
    const data = parseAnswer(await response.text());
    if (response.ok && !data) throw new Error("cut");
    setOffline(false);
    return { ok: response.ok, status: response.status, data: data ?? {} };
  } catch {
    setOffline(true);
    // A change the server had already accepted may be done.
    throw new ApiError(answered && init.method === "POST" ? UNSURE : OFFLINE, 0);
  } finally {
    clearTimeout(timer);
  }
}

// One renewal at a time: several screens may ask at once.
function renew(): Promise<Tokens | null> {
  if (!refreshing)
    refreshing = (async () => {
      const tokens = await currentTokens();
      if (!tokens) return null;
      const response = await request("/api/app/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: tokens.refresh_token }),
      });
      if (response.status === 401) {
        await forgetSession();
        signedOutListeners.forEach((listener) => listener());
        return null;
      }
      const { data } = response;
      if (!response.ok || !data.session) {
        // The server is busy or down. A token that still works keeps being
        // used; with an expired one, the next call would answer 401 and sign
        // the person out for something that passes in a minute.
        if (tokens.expires_at && tokens.expires_at > Date.now() / 1000 + 5) return tokens;
        throw new ApiError(
          typeof data.error === "string" ? data.error : OFFLINE,
          response.ok ? 503 : response.status,
        );
      }
      const next = data.session as Tokens;
      await saveSession(next);
      return next;
    })().finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function freshTokens() {
  const tokens = await currentTokens();
  if (!tokens) return null;
  const soon = Date.now() / 1000 + 60;
  if (tokens.expires_at && tokens.expires_at < soon) return renew();
  return tokens;
}

type Options = {
  method?: "GET" | "POST";
  body?: unknown;
  /** false for sign-in, which has no session yet. */
  auth?: boolean;
  /** Longer for uploads and payments (the server waits on Yappy). */
  timeoutMs?: number;
  /** The business the screen shows (its answer says which): a save goes there
   * and nowhere else, whatever is chosen by then. */
  business?: string;
  /** Staff PIN mode: sends the device's PIN session instead of an account. */
  pin?: boolean;
};

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const { method = "GET", body, auth: account = true, timeoutMs, pin = false, business: shown } = options;
  const auth = account && !pin;
  if (business === undefined) business = await readValue(DEVICE_KEYS.business);
  const pinHeader = pin ? await currentPinSession() : null;
  // A FormData body (a photo) goes as multipart; fetch sets its boundary.
  const multipart = typeof FormData !== "undefined" && body instanceof FormData;
  const send = async (tokens: Tokens | null) => {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (body !== undefined && !multipart) headers["Content-Type"] = "application/json";
    if (tokens) headers.Authorization = "Bearer " + tokens.access_token;
    const at = shown || business;
    if (tokens && at) headers["X-RP-Business"] = at;
    if (pinHeader) headers["X-RP-Pin"] = pinHeader;
    return request(path, {
      method,
      headers,
      body: body === undefined ? undefined : multipart ? (body as FormData) : JSON.stringify(body),
    }, timeoutMs);
  };
  let tokens = auth ? await freshTokens() : null;
  if (auth && !tokens) throw new ApiError("Inicia sesión de nuevo.", 401);
  let response = await send(tokens);
  if (auth && response.status === 401) {
    tokens = await renew();
    if (!tokens) throw new ApiError("Inicia sesión de nuevo.", 401);
    response = await send(tokens);
  }
  const { data } = response;
  if (!response.ok)
    throw new ApiError(
      typeof data.error === "string" ? data.error : OFFLINE,
      response.status,
    );
  return data as T;
}
