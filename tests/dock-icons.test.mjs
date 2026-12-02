import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The web and the app draw the dock with the same icon paths.
const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8").replace(/\r\n/g, "\n");

test("dock icons are the same on the web and in the app", () => {
  assert.equal(
    read("mobile/src/components/platform/dock-icon-paths.ts"),
    read("components/ui/dock-icon-paths.ts"),
  );
});
