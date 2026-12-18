import * as SecureStore from "expo-secure-store";

// The welcome screens end on "Verificar ahora", "Explorar" or the paywall's
// button. The tabs only exist once the session says the driver is onboarded
// (app/_layout.tsx), so the welcome screen can't push the next screen
// itself: it leaves the choice here and the tabs open it when they mount.
export type AfterWelcome = "verify" | "pay" | null;
let next: AfterWelcome = null;

export function openAfterWelcome(screen: AfterWelcome) {
  next = screen;
}

export function takeAfterWelcome() {
  const screen = next;
  next = null;
  return screen;
}

// The plan the driver picked on the onboarding's paywall (December 18,
// 2026). A new account must be verified before it pays, so the choice waits
// here and Membresía opens on it later, straight to "Pagar con Yappy".
export type PlanChoice = "monthly" | "annual";
const PLAN_KEY = "rp_plan_choice";

let planNow: PlanChoice | null = null;

export function rememberPlan(plan: PlanChoice) {
  planNow = plan;
  void SecureStore.setItemAsync(PLAN_KEY, plan).catch(() => {});
}

/** The plan picked in this launch (the tabs open the payment with it). */
export function chosenPlan() {
  return planNow;
}

export async function rememberedPlan(): Promise<PlanChoice | null> {
  try {
    const v = await SecureStore.getItemAsync(PLAN_KEY);
    return v === "monthly" || v === "annual" ? v : null;
  } catch {
    return null;
  }
}

// The onboarding's estimate ("Podrías ahorrar $43 al mes"), for the paywall
// after sign-up.
const ESTIMATE_KEY = "rp_estimate";

export function rememberEstimate(monthly: number) {
  void SecureStore.setItemAsync(ESTIMATE_KEY, String(Math.round(monthly))).catch(() => {});
}

export async function rememberedEstimate(): Promise<number | null> {
  try {
    const v = Number(await SecureStore.getItemAsync(ESTIMATE_KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}
