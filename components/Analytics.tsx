"use client";

import { useEffect } from "react";

// Visits to the public site for the funnel (#28): landing → /descuentos →
// /register. PostHog in cookieless mode: no cookies, no local storage, no
// recordings, no clicks; only which public page was opened. Signed-in areas
// (/driver, /business portal, /admin, /pin) are never sent. Off until
// NEXT_PUBLIC_POSTHOG_KEY is set. Server-side steps are in lib/analytics.ts.
//
// Events go through /ingest on this domain (proxy.ts passes them on without the
// session cookies), so the CSP stays 'self' and ad blockers don't drop the counts.

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const REGION = process.env.NEXT_PUBLIC_POSTHOG_REGION === "eu" ? "eu" : "us";

/** Public pages whose visits count. Anything else is dropped. */
const PUBLIC = /^\/(about|descuentos(\/[a-z]+)?|register|login|terminos|privacidad|normas-comercios|business\/register)?\/?$/;

let started = false;

export default function Analytics() {
  useEffect(() => {
    if (!KEY || started) return;
    started = true;
    void import("posthog-js").then(({ default: posthog }) => {
      posthog.init(KEY, {
        api_host: "/ingest",
        ui_host: "https://" + REGION + ".posthog.com",
        cookieless_mode: "always",
        person_profiles: "identified_only",
        capture_pageview: "history_change",
        capture_pageleave: false,
        autocapture: false,
        rageclick: false,
        capture_dead_clicks: false,
        capture_heatmaps: false,
        capture_exceptions: false,
        capture_performance: false,
        disable_session_recording: true,
        disable_surveys: true,
        disable_product_tours: true,
        disable_conversations: true,
        disable_web_experiments: true,
        disable_external_dependency_loading: true,
        advanced_disable_flags: true,
        before_send: (event) => {
          if (!event) return null;
          const url = String(event.properties?.$current_url || "");
          let path = "";
          try {
            path = new URL(url).pathname;
          } catch {
            return null;
          }
          if (!PUBLIC.test(path)) return null;
          // Only the page, never its query (login links can carry state).
          event.properties.$current_url = location.origin + path;
          delete event.properties.$referrer;
          return event;
        },
      });
    });
  }, []);
  return null;
}
