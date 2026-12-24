import { Alert, Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { AndroidImportance } from "expo-notifications";
import { api } from "./api";
import { APP_VARIANT, IS_BUSINESS_APP } from "./variant";

// Push notifications (server side: lib/platform/push.ts). After sign-in the
// app asks once for permission, gets this phone's Expo push token and sends
// it to /api/app/push; sign-out removes it. The server pushes the same
// notifications the bell shows (uses, payments, reviews, announcements,
// rewards), with the web path to open in data.href.
//
// Needs a store or development build with an EAS project id (`eas init`).
// iPhone only for now (December 3, 2026): Android needs Firebase
// (GOOGLE_SERVICES_JSON in app.config.ts), and until a build has it the
// app never asks Android users for permission. Expo Go on Android and the
// web preview have no push either.

let registered: string | null = null;

function supported() {
  if (Platform.OS === "web" || !Device.isDevice) return false;
  if (Platform.OS === "android") {
    // Expo Go dropped remote notifications on Android.
    if (Constants.executionEnvironment === "storeClient") return false;
    // No Firebase in this build: no push on Android.
    if (Constants.expoConfig?.extra?.androidPush !== true) return false;
  }
  return true;
}

function projectId(): string | undefined {
  const fromConfig = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)
    ?.projectId;
  return fromConfig ?? Constants.easConfig?.projectId;
}

/** How a notification shows while the app is open: like any other. */
export function showNotificationsInApp() {
  if (Platform.OS === "web") return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

// A new driver first sees our own screen about the notifications (the
// welcome's "Activa los avisos", December 18, 2026); only "Activar avisos"
// there brings up the system prompt, which iOS shows a single time. "Ahora
// no" is remembered, so the next launch doesn't ask behind their back.
const LATER_KEY = "rp_push_later";

/** Whether our own screen should ask: the system prompt was never shown. */
export async function pushAskable(): Promise<boolean> {
  if (!supported() || !projectId()) return false;
  try {
    const { status, canAskAgain } = await Notifications.getPermissionsAsync();
    return status === "undetermined" && canAskAgain !== false;
  } catch {
    return false;
  }
}

export type PushState = "on" | "off" | "blocked";

/** For Cuenta's "Avisos en el teléfono"; null where the app has no push. */
export async function pushState(): Promise<PushState | null> {
  if (!supported() || !projectId()) return null;
  try {
    const { status, canAskAgain } = await Notifications.getPermissionsAsync();
    if (status === "granted") return "on";
    return status === "undetermined" || canAskAgain ? "off" : "blocked";
  } catch {
    return null;
  }
}

export function pushLater() {
  void SecureStore.setItemAsync(LATER_KEY, "1").catch(() => {});
}

/**
 * RidePerks Comercios asks when there is something to wait for: right after an
 * owner sends a benefit or a request to review (December 23, 2026; it used to
 * bring up the system's question on opening, with no reason given). "Ahora no"
 * is remembered, and Cuenta → "Avisos en el teléfono" is the way back.
 */
export async function offerPush(): Promise<void> {
  if (!(await pushAskable())) return;
  try {
    if ((await SecureStore.getItemAsync(LATER_KEY)) === "1") return;
  } catch {
    /* Ask. */
  }
  Alert.alert("¿Te avisamos cuando lo revisemos?", "Recibirás la respuesta en tu teléfono.", [
    { text: "Ahora no", style: "cancel", onPress: pushLater },
    { text: "Activar avisos", isPreferred: true, onPress: () => void registerForPush() },
  ]);
}

/** What the app does on launch: register, and ask unless told "Ahora no".
 * Comercios never asks here (offerPush). */
export async function registerOnLaunch(): Promise<void> {
  let later = false;
  try {
    later = (await SecureStore.getItemAsync(LATER_KEY)) === "1";
  } catch {
    /* Ask as before. */
  }
  await registerForPush({ ask: !later && !IS_BUSINESS_APP });
}

/**
 * This phone's token when it was registered in an earlier launch (the app
 * was opened without signal, for example). Never asks for permission, and
 * never holds up a sign-out for more than a moment.
 */
async function tokenIfAllowed(): Promise<string | null> {
  const id = projectId();
  if (!supported() || !id) return null;
  try {
    if ((await Notifications.getPermissionsAsync()).status !== "granted") return null;
    return await Promise.race([
      Notifications.getExpoPushTokenAsync({ projectId: id }).then((r) => r.data),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
    ]);
  } catch {
    return null;
  }
}

/** Asks for permission (unless `ask` is false) and tells the server where to push. */
export async function registerForPush({ ask = true }: { ask?: boolean } = {}): Promise<boolean> {
  if (!supported()) return false;
  const id = projectId();
  if (!id) return false;
  try {
    if (Platform.OS === "android")
      await Notifications.setNotificationChannelAsync("default", {
        name: "Avisos de RidePerks",
        importance: AndroidImportance.HIGH,
      });
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted" && !ask) return false;
    if (status !== "granted") ({ status } = await Notifications.requestPermissionsAsync());
    if (status === "granted") void SecureStore.deleteItemAsync(LATER_KEY).catch(() => {});
    if (status !== "granted") return false;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: id });
    await api("/api/app/push", {
      method: "POST",
      body: { token, platform: Platform.OS, app: APP_VARIANT },
    });
    registered = token;
    return true;
  } catch (e) {
    // Never block the app over notifications; the next launch tries again.
    console.warn("[push]", e instanceof Error ? e.message : e);
    return false;
  }
}

/** Sign-out: this phone stops getting that account's notifications. */
export async function forgetPushToken(): Promise<void> {
  const token = registered ?? (await tokenIfAllowed());
  registered = null;
  if (!token) return;
  try {
    await api("/api/app/push", { method: "POST", body: { token, remove: true } });
  } catch {
    /* Offline: the server drops it when Expo reports the phone gone. */
  }
}
