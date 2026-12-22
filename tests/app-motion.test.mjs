import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// On iOS a view turned in 3D shares its depth with what is drawn around it:
// on a screen with a blue background behind, the membership card, the numbers
// and the button came out cut along a diagonal (December 22, 2026). Expo web
// doesn't show it, so it is forbidden here: turns are drawn flat, with scaleX.
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

test("the apps draw no 3D transforms", () => {
  const found = files("mobile/src").filter((path) => {
    const code = readFileSync(path, "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    return /\b(perspective|rotateX|rotateY|matrix3d)\b/.test(code);
  });
  assert.deepEqual(found, []);
});
