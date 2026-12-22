// The app on a bad connection: an answer that arrives cut is a failed call,
// never an empty screen kept on the phone (December 22, 2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isScreenData, parseAnswer } from "../mobile/src/lib/answer.ts";

test("only a whole answer counts", () => {
  const whole = JSON.stringify({ profile: { id: "1" }, recent: [] });
  assert.deepEqual(parseAnswer(whole), { profile: { id: "1" }, recent: [] });
  for (let cut = 0; cut < whole.length; cut++) assert.equal(parseAnswer(whole.slice(0, cut)), null, String(cut));
  for (const odd of ["null", "3", '"text"', "<html></html>"]) assert.equal(parseAnswer(odd), null, odd);
});

test("an empty answer is never kept as a screen", () => {
  for (const bad of [{}, null, undefined, "", 0]) assert.equal(isScreenData(bad), false);
  assert.equal(isScreenData({ recent: [] }), true);
});

test("the answer is read before the time limit is lifted", () => {
  const source = readFileSync(new URL("../mobile/src/lib/api.ts", import.meta.url), "utf8");
  const request = source.slice(source.indexOf("async function request("), source.indexOf("// One renewal at a time"));
  assert.ok(request.indexOf("response.text()") > 0);
  assert.ok(request.indexOf("response.text()") < request.indexOf("clearTimeout"));
  assert.doesNotMatch(source, /response\.json\(\)/);
});
