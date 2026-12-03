import type { ConfigContext, ExpoConfig } from "expo/config";

// app.json holds the whole config; this file only adds what must come from
// the environment at build time, so no key is ever committed.
//
// GOOGLE_MAPS_ANDROID_API_KEY: the Maps SDK for Android key, set as an EAS
// environment variable (or in a local, untracked shell). Without it the
// Android map shows blank tiles; iOS uses Apple Maps and needs no key.
// react-native-maps ships its own config plugin, which removes the key from
// the manifest unless it is passed here, so `android.config.googleMaps` in
// app.json would not work.
export default ({ config }: ConfigContext): ExpoConfig => {
  const androidKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim();
  return {
    ...config,
    name: config.name ?? "RidePerks",
    slug: config.slug ?? "rideperks",
    plugins: [
      ...(config.plugins ?? []),
      ["react-native-maps", androidKey ? { androidGoogleMapsApiKey: androidKey } : {}],
    ],
  };
};
