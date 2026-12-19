import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, ApiError, currentTokens, forgetSession, onSessionLost, saveSession } from "./api";
import type { Tokens } from "./tokens-store";
import { forgetCachedData, restoreCachedData } from "./use-api";
import { forgetSaved, readSaved, startSaving } from "./saved-data";
import { forgetPushToken } from "./push";
import { clearShortcuts } from "./quick-actions";
import { APP_VARIANT } from "./variant";

export type Profile = {
  id: string;
  full_name: string;
  phone: string | null;
  platform: string | null;
  status: "pending" | "verified" | "rejected" | "suspended";
  role: "driver" | "business";
  onboarded_at: string | null;
  /** Monthly summary email (missing from older servers). */
  summary_email?: boolean;
};

export type Audience = "driver" | "business";

/** The sign-up form (the web's /register and /business/register). */
export type SignUp = {
  audience: Audience;
  full_name: string;
  email: string;
  password: string;
  phone: string;
  platform: string;
  terms: boolean;
  /** Optional invitation code from another driver. */
  referral_code?: string;
};

type State =
  | { status: "loading" }
  /** notice: shown on the sign-in screen (e.g. after deleting the account);
   * noticeTone "success" for good news, else it reads as a problem. */
  | { status: "signedOut"; notice?: string; noticeTone?: NoticeTone }
  | { status: "signedIn"; profile: Profile; unread: number }
  /** A saved session exists but the server couldn't be reached. */
  | { status: "unreachable"; message: string };

type SessionValue = {
  state: State;
  signIn: (email: string, password: string, audience: Audience) => Promise<void>;
  /**
   * Creates the account and signs it in. Returns a message instead in the
   * rare case the account was created but couldn't be signed in.
   */
  register: (fields: SignUp) => Promise<string | null>;
  /** The driver saw the welcome screens (the server already knows). */
  markOnboarded: () => void;
  /** notice: shown on the sign-in screen afterwards. */
  signOut: (notice?: string, tone?: NoticeTone) => Promise<void>;
  /** Forgets this phone's session without asking the server (account closed). */
  endSession: (notice?: string, tone?: NoticeTone) => Promise<void>;
  reload: () => Promise<void>;
};

export type NoticeTone = "error" | "success";

const SessionContext = createContext<SessionValue | null>(null);

// Reads the saved session and asks the server who it belongs to. Without
// signal, a driver whose screens were saved on the phone (#9) still gets in
// and sees them; anything that needs the server says so when tried.
// With saved screens to fall back on, the start-up check waits 6 s instead
// of the usual 15: on a dead connection the splash used to stay up for the
// whole 15 s before showing them (found on a throttled test, December 15,
// 2026). A slow but working network then starts on the saved screens and
// each screen refreshes itself as usual.
const QUICK_START_MS = 6000;

// Drivers who finished the welcome screens in this launch. A reload that
// started before the server knew (the one right after sign-up) or the
// profile saved on the phone (no signal) would bring back onboarded_at
// null and, with it, the welcome screen and its confetti (December 19,
// 2026: the confetti played again on the paywall on TestFlight).
const onboardedHere = new Set<string>();

function keepOnboarded(state: State): State {
  if (state.status !== "signedIn" || state.profile.onboarded_at !== null || !onboardedHere.has(state.profile.id))
    return state;
  return { ...state, profile: { ...state.profile, onboarded_at: new Date().toISOString() } };
}

async function loadSession(): Promise<State> {
  return keepOnboarded(await readSession());
}

async function readSession(): Promise<State> {
  if (!(await currentTokens())) return { status: "signedOut" };
  try {
    const fallback = await readSaved<Profile>();
    const me = await api<{ profile: Profile; unread: number }>("/api/app/me", {
      timeoutMs: fallback?.entries.length ? QUICK_START_MS : undefined,
    });
    const saved = await readSaved<Profile>(me.profile.id);
    if (saved) restoreCachedData(saved.entries);
    startSaving(me.profile.id, me.profile, saved?.entries);
    return { status: "signedIn", profile: me.profile, unread: me.unread };
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      await forgetSession();
      await forgetSaved();
      return { status: "signedOut" };
    }
    const saved = e instanceof ApiError && e.status === 0 ? await readSaved<Profile>() : null;
    if (saved?.profile?.id === saved?.user && saved?.entries.length) {
      restoreCachedData(saved.entries);
      startSaving(saved.user, saved.profile, saved.entries);
      return { status: "signedIn", profile: saved.profile, unread: 0 };
    }
    return {
      status: "unreachable",
      message: e instanceof Error ? e.message : "No pudimos conectar.",
    };
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: "loading" });

  const reload = useCallback(async () => {
    setState(await loadSession());
  }, []);

  useEffect(() => {
    let active = true;
    void loadSession().then((next) => {
      if (active) setState(next);
    });
    const stop = onSessionLost(() => {
      forgetCachedData();
      void forgetSaved();
      clearShortcuts();
      setState({ status: "signedOut" });
    });
    return () => {
      active = false;
      stop();
    };
  }, []);

  const signIn = useCallback(
    async (email: string, password: string, audience: Audience) => {
      const result = await api<{ session: Tokens; profile: Profile }>(
        "/api/app/auth/login",
        // `app` asks the server to name the other app when the account is
        // of the other kind.
        { method: "POST", body: { email, password, audience, app: APP_VARIANT }, auth: false },
      );
      await saveSession(result.session);
      startSaving(result.profile.id, result.profile);
      setState({ status: "signedIn", profile: result.profile, unread: 0 });
      // The unread count comes with /me; refresh it quietly.
      void reload();
    },
    [reload],
  );

  const register = useCallback(
    async (fields: SignUp) => {
      const result = await api<
        { session: Tokens; profile: Profile } | { created: true; message: string }
      >("/api/app/auth/register", { method: "POST", body: fields, auth: false });
      if ("message" in result) return result.message;
      await saveSession(result.session);
      startSaving(result.profile.id, result.profile);
      setState({ status: "signedIn", profile: result.profile, unread: 0 });
      void reload();
      return null;
    },
    [reload],
  );

  const markOnboarded = useCallback(() => {
    setState((s) => {
      if (s.status !== "signedIn") return s;
      onboardedHere.add(s.profile.id);
      const profile = { ...s.profile, onboarded_at: new Date().toISOString() };
      // The profile saved on the phone too, for a start without signal.
      startSaving(profile.id, profile);
      return { ...s, profile };
    });
  }, []);

  const signOut = useCallback(async (notice?: string, noticeTone?: NoticeTone) => {
    await forgetPushToken();
    try {
      await api("/api/app/auth/logout", { method: "POST" });
    } catch {
      /* Offline or already expired: forgetting it here is what matters. */
    }
    await forgetSession();
    forgetCachedData();
    await forgetSaved();
    clearShortcuts();
    setState({ status: "signedOut", notice, noticeTone });
  }, []);

  const endSession = useCallback(async (notice?: string, noticeTone?: NoticeTone) => {
    await forgetSession();
    forgetCachedData();
    await forgetSaved();
    clearShortcuts();
    setState({ status: "signedOut", notice, noticeTone });
  }, []);

  const value = useMemo(
    () => ({ state, signIn, register, markOnboarded, signOut, endSession, reload }),
    [state, signIn, register, markOnboarded, signOut, endSession, reload],
  );
  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession() {
  const value = use(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
