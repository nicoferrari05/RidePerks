import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// Who may do what (December 22, 2026). Every door into the server has to ask
// who is there before anything else: removing one of those lines used to leave
// every test passing. A new door fails here until it has its check, or until
// it's added to the short public lists below, with the reason.

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const read = (path) => readFileSync(join(root, path), "utf8").replace(/\r\n/g, "\n");
function files(dir, wanted, out = []) {
  for (const name of readdirSync(join(root, dir))) {
    const path = dir + "/" + name;
    if (statSync(join(root, path)).isDirectory()) files(path, wanted, out);
    else if (wanted.test(name)) out.push(path);
  }
  return out;
}
/** The code of each exported function: from its name to the next export. */
function functions(source) {
  const marks = [...source.matchAll(/^export (?:async function|const) (\w+)/gm)];
  return marks.map((m, i) => ({
    name: m[1],
    body: source.slice(m.index, marks[i + 1]?.index).replace(/^\s*\/\/.*$/gm, ""),
  }));
}
/** The part of a function that runs before it reads or writes anything. */
const beforeData = (body) => body.split(/getSupabaseAdmin\(|\bdb\b|\.rpc\(|\.from\(/)[0];

// ---------- Server actions (the web's forms; the app's routes call them too)

const GUARDS =
  /await (requireAdmin|requireDriver|requireBusiness|actor|owner|mediaBusiness|currentProfile)\(/;
// Forms for people who haven't signed in, or that only close a session.
const OPEN_ACTIONS = new Set([
  "login",
  "signup",
  "signupBusiness",
  "recover",
  "logout",
  "enterPin",
  "leavePin",
  // Who changes their password proves it with the current one, or arrives from
  // the recovery email (lib/recovery.ts): both checked inside.
  "changePassword",
]);
const actionFiles = ["app", "lib"]
  .flatMap((dir) => files(dir, /\.tsx?$/))
  .filter((path) => /^\s*["']use server["']/.test(read(path)));

test("every server action asks who is there before touching data", () => {
  assert.ok(actionFiles.length >= 10, "the action files were found");
  const open = [];
  for (const path of actionFiles)
    for (const { name, body } of functions(read(path)))
      if (!OPEN_ACTIONS.has(name) && !GUARDS.test(beforeData(body))) open.push(path + " " + name);
  assert.deepEqual(open, []);
});

test("every admin action needs the admin's session", () => {
  for (const path of actionFiles.filter((p) => /\/(admin-|access-)/.test(p)))
    for (const { name, body } of functions(read(path)))
      assert.match(beforeData(body), /await (requireAdmin|actor|mediaBusiness)\(/, path + " " + name);
  assert.match(beforeData(read("lib/platform/access-actions.ts").split("async function actor()")[1]), /await requireAdmin\(\)/);
  assert.match(beforeData(read("lib/platform/admin-actions.ts").split("async function mediaBusiness(")[1]), /await requireAdmin\(\)/);
  // The one admin action outside those files.
  const resolve = functions(read("lib/platform/support-actions.ts")).find((f) => f.name === "resolveSupport");
  assert.match(beforeData(resolve.body), /await requireAdmin\(\)/);
});

test("an action signed only by whoever is there never goes on without a person", () => {
  for (const path of actionFiles)
    for (const { name, body } of functions(read(path))) {
      const found = body.match(/const (\w+) = await currentProfile\(\);\s*([^;]*;)/);
      if (found && !/await requireAdmin\(\)/.test(beforeData(body)))
        assert.match(found[2], new RegExp("if \\(!" + found[1] + "\\b"), path + " " + name);
    }
});

test("only the owner changes a business, its benefits and its staff", () => {
  const source = read("lib/platform/business-actions.ts");
  const mine = functions(source);
  for (const name of [
    "createStaffInvite",
    "removeStaff",
    "saveMerchantInfo",
    "saveMerchantBenefit",
    "requestBenefitChange",
    "cancelBenefitRequest",
    "saveHours",
    "uploadBusinessMedia",
    "removeBusinessMedia",
  ])
    assert.match(beforeData(mine.find((f) => f.name === name).body), /await owner\(form\)/, name);
  const owner = source.split("async function owner(form: FormData)")[1].split("\n}")[0];
  assert.match(owner, /await requireBusiness\(\)/);
  assert.match(owner, /role !== "owner"/);
  // Someone with two businesses: a save goes to the one the form names, or
  // nowhere. Every form of the portal has to name it.
  assert.match(owner, /form\.get\("for_business"\)/);
  assert.match(owner, /row\.role !== "owner"/);
  const forms = ["Merchant", "Staff", "App"].map((f) => read("components/platform/" + f + "Forms.tsx")).join("\n");
  assert.equal(forms.split("<BusinessField />").length - 1, 10);
});

// ---------- Routes

const routes = files("app", /^route\.tsx?$/);
const rules = [
  // The phone apps.
  [/^app\/api\/app\/(auth\/(login|register|recover|refresh))\//, null],
  [/^app\/api\/app\/auth\/logout\//, /await appBearerToken\(\)/],
  [/^app\/api\/app\/driver\//, /await requireAppProfile\("driver"\)/],
  // The counter's rules live with the code itself, for owners and staff.
  [/^app\/api\/app\/business\/(preview|redeem|purchase)\//, /await currentProfile\(\)/],
  [/^app\/api\/app\/business\//, /await requireAppProfile\("business"\)/],
  [/^app\/api\/app\/pin\/session\//, /await (checkPin|pinBusinessFrom)\(/],
  [/^app\/api\/app\/pin\//, /await pinBusinessFrom\(/],
  [/^app\/api\/app\//, /await requireAppProfile\(/],
  // The web.
  [/^app\/api\/admin\/(login|logout)\//, null],
  [/^app\/api\/admin\//, /await verifySessionToken\(/],
  [/^app\/admin\//, /await requireAdmin\(\)/],
  [/^app\/business\//, /await requireBusiness\(\)/],
  [/^app\/driver\//, /await requireDriver\(\)|await currentProfile\(\)/],
  [/^app\/api\/(platform|payments\/yappy\/route)/, /await currentProfile\(\)/],
  [/^app\/api\/pin\//, /await pinBusiness\(\)/],
  // Other computers: each proves itself with a secret.
  [/^app\/api\/cron\//, /CRON_SECRET/],
  [/^app\/api\/payments\/yappy\/ipn\//, /verifyYappyNotification\(/],
  [/^app\/api\/email\/unsubscribe\//, /unsubscribe/i],
  // Public on purpose: nothing about anybody comes out of them.
  [/^app\/(api\/health|auth\/callback|r\/\[code\]|sentry-tunnel)\//, null],
];

test("every route has its check, the right one for its section", () => {
  const wrong = [];
  for (const path of routes) {
    const rule = rules.find(([where]) => where.test(path));
    if (!rule) wrong.push(path + ": no rule, say who may call it");
    else if (rule[1])
      for (const { name, body } of functions(read(path)))
        if (/^(GET|POST|PUT|PATCH|DELETE)$/.test(name) && !rule[1].test(body))
          wrong.push(path + " " + name + ": without its check");
  }
  assert.deepEqual(wrong, []);
});

test("what a phone asks for belongs to whoever asks", () => {
  // Each of these looks something up by an id that comes from the phone.
  const own = {
    "app/api/app/driver/receipts/[id]/route.ts": /receiptData\(p, /,
    "app/api/app/driver/codes/[token]/route.ts": /codeStatus\(p\.id, /,
  };
  for (const [path, check] of Object.entries(own)) assert.match(read(path), check, path);
  const receipt = functions(read("lib/payments/membership.ts")).find((f) => f.name === "receiptData");
  assert.match(receipt.body, /\.eq\("driver_id", profile\.id\)/);
});

test("every page behind a sign-in asks for it", () => {
  // Pages under these folders are framed by a layout that asks, and Next can
  // render a page without its layout: the page (or what it calls) asks too.
  for (const [path, check] of [
    ["app/admin/(portal)/layout.tsx", /await requireAdmin\(\)/],
    ["app/business/(portal)/layout.tsx", /await requireBusiness\(\)/],
  ])
    assert.match(read(path), check, path);
  // A page that only sends elsewhere, or only shows fixed text, has nothing to
  // protect: it's the one that imports data or components that needs to ask.
  const quiet = (source) => !/lib\/(platform\/(?!admin-params")|supabase|payments)/.test(source);
  for (const [folder, check] of [
    ["app/admin/(portal)", /await requireAdmin\(\)/],
    ["app/business/(portal)", /await requireBusiness\(\)/],
    ["app/driver", /await requireDriver\(\)/],
  ])
    assert.deepEqual(
      files(folder, /^page\.tsx$/).filter((p) => !quiet(read(p)) && !check.test(read(p))),
      [],
    );
});

test("the gate in front of the site covers the private sections", () => {
  const proxy = read("proxy.ts");
  for (const path of ["/admin/:path*", "/api/admin/:path*", "/driver/:path*", "/business/:path*", "/account/:path*"])
    assert.ok(proxy.includes('"' + path + '"'), path);
});
