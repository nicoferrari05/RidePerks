import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The compliance checkbox says the same words on the web portal and in the
// RidePerks Comercios app (the app can't import lib/platform).
const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const sentence = (source) => source.match(/COMPLIANCE_CHECKBOX =\s*"([^"]+)"/)?.[1];

test("the compliance checkbox reads the same on the web and in the app", () => {
  const web = sentence(read("lib/platform/compliance.ts"));
  const app = sentence(read("mobile/src/app/manage/benefit.tsx"));
  assert.ok(web && web.includes("Contrato de Afiliación"));
  assert.equal(app, web);
});
