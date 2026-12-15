import { Platform } from "react-native";
import * as Sentry from "@sentry/react-native";
import * as Updates from "expo-updates";
import { scrubBreadcrumb, scrubEvent } from "@/lib/sentry-scrub";
import { APP_VARIANT } from "@/lib/variant";

// Sentry for both store apps (December 15, 2026): JavaScript errors and
// native crashes on iOS and Android, nothing that identifies a person. Off
// until EXPO_PUBLIC_SENTRY_DSN is set (an EAS environment variable), and
// never in development, Expo Go's dev mode or Expo web. Project
// `rideperks-apps` in the `rideperks` organization (US region), shared by
// RidePerks and RidePerks Comercios: the `app` tag says which one.
// Imported first by src/app/_layout.tsx.
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim() || undefined;

export const sentryEnabled = Boolean(dsn) && !__DEV__ && Platform.OS !== "web";

if (sentryEnabled) {
  Sentry.init({
    dsn,
    // The build's EAS channel without the app suffix: production, preview…
    environment: Updates.channel?.replace(/-comercios$/, "") || "production",
    // No personal data from the SDK's integrations (the React Native SDK
    // takes this instead of the web's dataCollection); lib/sentry-scrub.ts
    // removes what can still slip into messages and breadcrumbs.
    sendDefaultPii: false,
    // Never a picture or a tree of the screen: both can show a person's data.
    attachScreenshot: false,
    attachViewHierarchy: false,
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
    // A phone without signal is not a bug (the app already says so).
    ignoreErrors: ["Network request failed", "Aborted"],
    initialScope: { tags: { app: APP_VARIANT } },
  });
}

export { Sentry };
