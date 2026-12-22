// Visits to PostHog (/ingest, proxy.ts) never carry what signs someone in.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ingestHeaders, ingestTarget, isIngest } from "../lib/ingest.ts";

test("the session cookies stay here", () => {
  const sent = ingestHeaders(
    new Headers({
      cookie: "rp_admin=x; sb-auth-token=y; rp_pin=z",
      authorization: "Bearer x",
      referer: "https://www.rideperks.app/login?next=/driver",
      "x-rp-pin": "x",
      "x-hosting-token": "x",
      "content-type": "text/plain",
      "user-agent": "Prueba",
    }),
    "us.i.posthog.com",
  );
  assert.deepEqual([...sent.keys()].sort(), ["content-type", "host", "user-agent"]);
  assert.equal(sent.get("host"), "us.i.posthog.com");
});

test("a visit only ever goes to PostHog, with its path whole", () => {
  assert.equal(ingestTarget("/ingest/e/", "?ip=0", undefined).href, "https://us.i.posthog.com/e/?ip=0");
  assert.equal(ingestTarget("/ingest/static/array.js", "", "eu").href, "https://eu-assets.i.posthog.com/static/array.js");
  for (const path of ["/ingest//otro.com/x", "/ingest/@otro.com", "/ingest/\\otro.com", "/ingest"])
    assert.match(ingestTarget(path, "", "us").host, /^us(-assets)?\.i\.posthog\.com$/, path);
  assert.equal(isIngest("/ingestion"), false);
});

test("nothing forwards visits around the proxy", () => {
  const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
  assert.doesNotMatch(read("next.config.mjs"), /posthog\.com/);
  assert.match(read("proxy.ts"), /"\/ingest\/:path\*"/);
});
