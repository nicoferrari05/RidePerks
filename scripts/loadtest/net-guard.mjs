// Load test: loaded into the Next server with --import, before Next. No
// request may leave this computer: local addresses pass, Yappy goes to the
// fake Yappy in the local gateway, and everything else (Resend, Expo push,
// PostHog, Sentry, a production Supabase by mistake) gets a canned answer
// and is counted at /__guard on the gateway.
const realFetch = globalThis.fetch;
const GATEWAY = process.env.LOADTEST_GATEWAY || "http://127.0.0.1:54321";
const LOCAL = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

globalThis.fetch = async function guardedFetch(input, init) {
  const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const url = new URL(href);
  if (LOCAL.has(url.hostname)) return realFetch(input, init);
  if (url.hostname === "apipagosbg.bgeneral.cloud")
    return realFetch(GATEWAY + "/__yappy" + url.pathname, init);
  realFetch(GATEWAY + "/__guard", { method: "POST", body: url.hostname }).catch(() => {});
  // Resend answers { id }, Expo push { data: [...] }: both read as success.
  const count = (() => {
    try {
      const body = JSON.parse(typeof init?.body === "string" ? init.body : "[]");
      return Array.isArray(body) ? body.length : 1;
    } catch {
      return 1;
    }
  })();
  const data = Array.from({ length: count }, () => ({ status: "ok", id: "loadtest" }));
  return new Response(JSON.stringify({ id: "loadtest", data }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
};
