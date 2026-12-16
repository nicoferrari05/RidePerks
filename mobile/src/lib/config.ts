import Constants from "expo-constants";
import { Platform } from "react-native";

// Always www: the apex answers every request with a redirect to www (308),
// and iOS drops the Authorization header when it follows a redirect to
// another host, so every signed-in call came back 401 and the first
// TestFlight build signed the user out a second after signing in
// (December 17, 2026).
const PRODUCTION = "https://www.rideperks.app";

/**
 * Where the backend lives. Store builds talk to www.rideperks.app. While
 * developing, the app talks to `npm run dev` on the computer that serves
 * the Expo bundle (same Wi-Fi), on port 3000 unless EXPO_PUBLIC_API_PORT
 * says otherwise. EXPO_PUBLIC_API_URL overrides both.
 */
export function apiBaseUrl(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  if (!__DEV__) return PRODUCTION;
  const host = Constants.expoConfig?.hostUri?.split(":")[0];
  // Testers far away (#59): `expo start --tunnel` with RP_MOCK_API, where
  // Metro itself forwards /api/ to the fake API (metro.config.js). The
  // tunnel's address changes on every start, so take it from the bundle.
  if (process.env.EXPO_PUBLIC_API_SAME_HOST === "1" && host && Platform.OS !== "web") {
    return "https://" + host;
  }
  const port = process.env.EXPO_PUBLIC_API_PORT || "3000";
  if (Platform.OS === "web") return "http://localhost:" + port;
  return host ? "http://" + host + ":" + port : PRODUCTION;
}

export const WEB_URL = PRODUCTION;
