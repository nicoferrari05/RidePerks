// Expo's Metro config plus Sentry's: it adds debug ids to the bundle and its
// source maps, so Sentry can show the real file and line of an error from a
// store build or an EAS Update (see src/lib/sentry.ts). Nothing else changes.
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

module.exports = getSentryExpoConfig(__dirname, {
  // No session replay or feedback widget on Expo web, and no component
  // names or texts written into the bundle.
  includeWebReplay: false,
  includeWebFeedback: false,
  annotateReactComponents: false,
});
