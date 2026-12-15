import * as Sentry from "@sentry/nextjs";
import { sentryEnabled, sentryOptions } from "@/lib/sentry-config";

// Error reports from the server (pages, server actions, route handlers,
// proxy.ts), Node and Edge alike. lib/sentry-config.ts says what is sent.
export function register() {
  if (sentryEnabled) Sentry.init(sentryOptions);
}

export const onRequestError = Sentry.captureRequestError;
