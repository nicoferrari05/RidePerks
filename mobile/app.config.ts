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
// Permissions per app (December 16, 2026, from the App Store audit): the
// drivers' app never opens the camera and RidePerks Comercios never asks for
// the location. Both native modules are still linked into both binaries
// (one codebase), and iOS rejects an upload whose binary uses the camera or
// location API without a purpose string (ITMS-90683), so each app keeps the
// string but says the truth for that app. Android drops the permission
// itself from the manifest (blockedPermissions).
const PURPOSE = {
  driver: {
    camera: "RidePerks no abre la cámara. Escanear los códigos QR se hace desde la app RidePerks Comercios.",
    photos: "RidePerks usa tus fotos solo cuando eliges una: la captura de tu perfil de conductor para verificar tu cuenta.",
    location: "RidePerks usa tu ubicación solo para ordenar los comercios por cercanía. No la guardamos ni la enviamos.",
  },
  business: {
    camera: "RidePerks Comercios usa la cámara para escanear el código QR de los conductores.",
    photos: "RidePerks Comercios usa tus fotos solo cuando eliges una: el logo y las fotos de tu comercio.",
    location: "RidePerks Comercios no usa tu ubicación.",
  },
};
const BLOCKED = {
  driver: ["android.permission.CAMERA"],
  business: ["android.permission.ACCESS_FINE_LOCATION", "android.permission.ACCESS_COARSE_LOCATION"],
};

type Plugin = NonNullable<ExpoConfig["plugins"]>[number];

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
  const purpose = business ? PURPOSE.business : PURPOSE.driver;
  // app.json's plugin options with this app's purpose strings, and its own
  // start-up picture (the same one components/intro/Intro.tsx shows after).
  const withPurpose = (plugin: Plugin): Plugin => {
    if (!Array.isArray(plugin)) return plugin;
    const [name, options] = plugin as [string, Record<string, unknown>];
    if (name === "expo-camera") return [name, { ...options, cameraPermission: purpose.camera }];
    if (name === "expo-image-picker")
      return [name, { ...options, cameraPermission: purpose.camera, photosPermission: purpose.photos }];
    if (name === "expo-splash-screen" && business)
      return [name, { ...options, image: "./assets/images/splash-lockup-comercios.png" }];
    if (name === "expo-location") return [name, { ...options, locationWhenInUsePermission: purpose.location }];
    return plugin;
  };

  return {
    ...config,
    name: business ? "RidePerks Comercios" : "RidePerks",
    slug: config.slug ?? "rideperks",
    scheme: business ? "rideperks-comercios" : "rideperks",
    // Each app its own icon (December 16, 2026, the designer's package:
    // artifacts/brand-assets.py): RidePerks the symbol, RidePerks Comercios
    // the symbol with "Comercios" under it. Light and dark on iPhone.
    icon: business ? "./assets/images/icon-comercios.png" : config.icon,
    ios: {
      ...config.ios,
      bundleIdentifier: id,
      icon: business
        ? { light: "./assets/images/icon-comercios.png", dark: "./assets/images/icon-comercios-dark.png" }
        : config.ios?.icon,
    },
    android: {
      ...config.android,
      package: id,
      adaptiveIcon: business
        ? {
            ...config.android?.adaptiveIcon,
            foregroundImage: "./assets/images/android-icon-foreground-comercios.png",
            monochromeImage: "./assets/images/android-icon-foreground-comercios.png",
          }
        : config.android?.adaptiveIcon,
      blockedPermissions: [
        ...(config.android?.blockedPermissions ?? []),
        ...(business ? BLOCKED.business : BLOCKED.driver),
      ],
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
      ...(config.plugins ?? []).map(withPurpose),
      ["react-native-maps", androidKey ? { androidGoogleMapsApiKey: androidKey } : {}],
      // Sentry (src/lib/sentry.ts): native crash reporting, and the upload of
      // source maps and debug symbols during EAS builds when the secret
      // SENTRY_AUTH_TOKEN exists in EAS. Organization and project are not
      // secret.
      ["@sentry/react-native/expo", { organization: "rideperks", project: "rideperks-apps", url: "https://sentry.io/" }],
      // Android builds that fit EAS's machine: ARM only, two Gradle workers (plugins/with-arm-only.js).
      "./plugins/with-arm-only",
      // iPhone: waves and logo in one start-up picture, from the first instant (plugins/with-start-up-picture.js).
      [
        "./plugins/with-start-up-picture",
        { image: business ? "./assets/images/start-up-comercios.jpg" : "./assets/images/start-up.jpg" },
      ],
    ],
  };
};
