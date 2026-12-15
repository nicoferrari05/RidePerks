// Expo's Metro config plus Sentry's: it adds debug ids to the bundle and its
// source maps, so Sentry can show the real file and line of an error from a
// store build or an EAS Update (see src/lib/sentry.ts). Nothing else changes.
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

const config = getSentryExpoConfig(__dirname, {
  // No component names or texts written into the bundle.
  annotateReactComponents: false,
  // Keep includeWebReplay / includeWebFeedback at their defaults: setting
  // includeWebFeedback to false (December 15, 2026) emptied
  // @sentry-internal/feedback for iOS and Android too, and @sentry/browser
  // calls into it while loading, so the app crashed on launch ("undefined is
  // not a function" in feedbackAsync.js). Replay and feedback are never
  // turned on (src/lib/sentry.ts), so the extra code only costs bundle size.
});

// Testers far away (#59): with RP_MOCK_API set (for example
// http://localhost:3400, artifacts/mock-api.mjs), Metro also forwards
// /api/ and /mock/ to that fake API, so one `expo start --tunnel` serves
// both the app and its data, and EXPO_PUBLIC_API_URL can be the tunnel's
// own address. Development only: store builds never read this file's
// server settings.
const mockApi = process.env.RP_MOCK_API;
if (mockApi) {
  const http = require("node:http");
  const target = new URL(mockApi);
  const previous = config.server?.enhanceMiddleware;
  config.server = {
    ...config.server,
    enhanceMiddleware: (middleware, server) => {
      const inner = previous ? previous(middleware, server) : middleware;
      return (req, res, next) => {
        if (!/^\/(api|mock)\//.test(req.url ?? "")) return inner(req, res, next);
        const upstream = http.request(
          { host: target.hostname, port: target.port, path: req.url, method: req.method, headers: req.headers },
          (answer) => {
            res.writeHead(answer.statusCode ?? 502, answer.headers);
            answer.pipe(res);
          },
        );
        upstream.on("error", () => {
          res.statusCode = 502;
          res.end();
        });
        req.pipe(upstream);
      };
    },
  };
}

module.exports = config;
