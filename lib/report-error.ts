import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

/**
 * Sends an error that one of the web's error pages caught to Sentry. Errors
 * from the server reach the page with a `digest` and were already reported
 * there (instrumentation.ts), so only browser errors are sent from here.
 */
export function useReportError(error: unknown) {
  useEffect(() => {
    const digest =
      typeof error === "object" && error !== null && "digest" in error
        ? (error as { digest?: unknown }).digest
        : undefined;
    if (!digest) Sentry.captureException(error);
  }, [error]);
}
