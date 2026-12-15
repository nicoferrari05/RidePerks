import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scrubBreadcrumb, scrubEvent, scrubText } from "../lib/sentry-scrub.ts";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("the phone app's Sentry scrubber is an exact copy of the web's", () => {
  assert.equal(read("mobile/src/lib/sentry-scrub.ts"), read("lib/sentry-scrub.ts"));
});

test("texts lose emails, tokens, one-time codes and query strings", () => {
  assert.equal(scrubText("Ya existe ana.perez+1@correo.com.pa"), "Ya existe [correo]");
  assert.equal(scrubText("GET /api/app/driver/codes/9f3KQ2 failed"), "GET /api/app/driver/codes/[código] failed");
  assert.equal(scrubText("https://www.rideperks.app/r/ANA123"), "https://www.rideperks.app/r/[código]");
  assert.equal(
    scrubText("fetch https://rideperks.app/auth/callback?code=abc&next=/account#x failed"),
    "fetch https://rideperks.app/auth/callback failed",
  );
  assert.equal(scrubText("/business/join?invite=XYZ"), "/business/join");
  assert.equal(scrubText("Authorization: Bearer abc.def-123"), "Authorization: Bearer [token]");
  assert.equal(scrubText("jwt eyJhbGciOi.eyJzdWIiOi.sig_-x"), "jwt [token]");
  assert.equal(scrubText("¿Falla la cámara? Escribe el código"), "¿Falla la cámara? Escribe el código");
});

test("events lose the user, the request's private parts and personal text", () => {
  const event = scrubEvent({
    user: { id: "u1", email: "a@b.co", ip_address: "1.2.3.4" },
    request: {
      url: "https://rideperks.app/driver?q=gas",
      cookies: { sb: "x" },
      headers: { authorization: "Bearer x" },
      data: { password: "x" },
      query_string: "q=gas",
    },
    message: "Error de luis@x.com",
    exception: { values: [{ type: "Error", value: "No user carla@x.com" }] },
    breadcrumbs: [
      { category: "console", level: "log", message: "token secreto" },
      { category: "fetch", data: { url: "/api/app/driver/codes/ABC?x=1", method: "GET" } },
    ],
  });
  assert.equal(event.user, undefined);
  assert.deepEqual(event.request, { url: "https://rideperks.app/driver" });
  assert.equal(event.message, "Error de [correo]");
  assert.equal(event.exception.values[0].value, "No user [correo]");
  assert.equal(event.breadcrumbs.length, 1);
  assert.deepEqual(event.breadcrumbs[0].data, { url: "/api/app/driver/codes/[código]", method: "GET" });
});

test("console breadcrumbs stay only for warnings and errors, and lose bodies", () => {
  assert.equal(scrubBreadcrumb({ category: "console", level: "info", message: "hola" }), null);
  assert.deepEqual(scrubBreadcrumb({ category: "console", level: "error", message: "falló para x@y.com" }), {
    category: "console",
    level: "error",
    message: "falló para [correo]",
  });
  assert.deepEqual(
    scrubBreadcrumb({ category: "navigation", data: { from: "/r/ABC", to: "/register?ref=ABC", body: "x" } }),
    { category: "navigation", data: { from: "/r/[código]", to: "/register" } },
  );
});
