import type { ConfigContext, ExpoConfig } from "expo/config";

// app.json holds the shared config; this file adds what depends on the
// build: which of the two store apps it is, and the keys that must never be
// committed.
//
// APP_VARIANT (decided December 3, 2026: two apps, one codebase):
//  * unset: RidePerks, the drivers' app (app.rideperks).
//  * "business": RidePerks Comercios, for business owners, staff and the
//    business PIN (app.rideperks.comercios).
// eas.json sets it per build profile. For Expo Go, start Expo with it:
// PowerShell `$env:APP_VARIANT="business"; npx expo start`.
// Bundle ids can't change once an app is published.
//
// GOOGLE_MAPS_ANDROID_API_KEY: the Maps SDK for Android key, set as an EAS
// environment variable (or in a local, untracked shell). Without it the
// Android map shows blank tiles; iOS uses Apple Maps and needs no key.
// react-native-maps ships its own config plugin, which removes the key from
// the manifest unless it is passed here, so `android.config.googleMaps` in
// app.json would not work.
//
// GOOGLE_SERVICES_JSON: path to the Firebase google-services.json, which
// Android push notifications need. Set as an EAS "file" environment
// variable, so the file stays out of this public repo. Without it (the
// user's choice on December 3, 2026: push on iPhone only for now) the
// Android apps never ask for notification permission (extra.androidPush).
export default ({ config }: ConfigContext): ExpoConfig => {
  const business = process.env.APP_VARIANT === "business";
  const id = business ? "app.rideperks.comercios" : "app.rideperks";
  const androidKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim();
  const googleServices = process.env.GOOGLE_SERVICES_JSON?.trim();
  // Written into app.json by `eas init`; EAS Update needs it.
  const projectId = (config.extra?.eas as { projectId?: string } | undefined)?.projectId;
  // Testers far away (#59): with RP_EXPO_GO_GUEST=1 the dev server leaves
  // the EAS project out, so Expo CLI doesn't sign the manifest with the
  // owner's account and Expo Go on a tester's phone opens the tunnel without
  // signing in to that account. Never set for builds or updates.
  const guest = process.env.RP_EXPO_GO_GUEST === "1";
  const { eas: _eas, ...extraWithoutEas } = (config.extra ?? {}) as Record<string, unknown>;

  return {
    ...config,
    name: business ? "RidePerks Comercios" : "RidePerks",
    slug: config.slug ?? "rideperks",
    scheme: business ? "rideperks-comercios" : "rideperks",
    ios: { ...config.ios, bundleIdentifier: id },
    android: {
      ...config.android,
      package: id,
      ...(googleServices ? { googleServicesFile: googleServices } : {}),
    },
    updates: projectId && !guest
      ? { ...config.updates, url: "https://u.expo.dev/" + projectId }
      : config.updates,
    extra: {
      ...(guest ? extraWithoutEas : config.extra),
      variant: business ? "business" : "driver",
      androidPush: Boolean(googleServices),
    },
    plugins: [
      ...(config.plugins ?? []),
      ["react-native-maps", androidKey ? { androidGoogleMapsApiKey: androidKey } : {}],
      // Sentry (src/lib/sentry.ts): native crash reporting, and the upload of
      // source maps and debug symbols during EAS builds when the secret
      // SENTRY_AUTH_TOKEN exists in EAS. Organization and project are not
      // secret.
      ["@sentry/react-native/expo", { organization: "rideperks", project: "rideperks-apps", url: "https://sentry.io/" }],
    ],
  };
};
