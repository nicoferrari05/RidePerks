import * as Sentry from "@sentry/nextjs";
import { sentryEnabled, sentryOptions } from "@/lib/sentry-config";

// Error reports from the browser (lib/sentry-config.ts says what is sent).
if (sentryEnabled) {
  Sentry.init({
    ...sentryOptions,
    tunnel: "/sentry-tunnel",
    denyUrls: [/^chrome-extension:\/\//, /^moz-extension:\/\//, /^safari-(web-)?extension:\/\//],
  });
}
