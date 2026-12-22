import test from "node:test";
import assert from "node:assert/strict";
import { MILESTONES, milestones, milestonesPassed, nextMilestone } from "../lib/platform/milestones.ts";

const ids = (list) => list.filter((m) => m.reached).map((m) => m.id);

test("a new driver has no marks and is closest to the first use", () => {
  const all = milestones({ total: 0, count: 0 });
  assert.equal(all.length, MILESTONES.length);
  assert.deepEqual(ids(all), []);
  assert.ok(all.every((m) => m.progress === 0 && m.left));
  assert.equal(all[0].left, "Te falta 1 uso");
});

test("marks are reached exactly at their value, in cents", () => {
  assert.deepEqual(ids(milestones({ total: 14.99, count: 3 })), ["uses-1"]);
  assert.deepEqual(ids(milestones({ total: 15, count: 3 })), ["uses-1", "saved-15"]);
  // 0.1 + 0.2 style sums must not miss a mark.
  assert.ok(ids(milestones({ total: 49.7 + 0.1 + 0.1 + 0.1, count: 9 })).includes("saved-50"));
  assert.equal(milestones({ total: 14.99, count: 3 })[1].left, "Te faltan $0.01");
});

test("every mark has its words, without promising anything", () => {
  for (const m of milestones({ total: 5000, count: 500 })) {
    assert.ok(m.title && m.line && m.face, m.id);
    assert.equal(m.left, null);
    assert.equal(m.progress, 1);
  }
  const line = Object.fromEntries(milestones({ total: 0, count: 0 }).map((m) => [m.id, m.line]));
  assert.equal(line["saved-15"], "Ahorraste lo que cuesta un mes de membresía.");
  assert.equal(line["saved-100"], "Ahorraste lo que cuestan 6 meses de membresía.");
});

test("the first use is celebrated as the first, whatever it saved", () => {
  const r = milestonesPassed({ total: 20, count: 1 }, 20);
  assert.equal(r.milestone.id, "uses-1");
  assert.equal(r.next.id, "saved-50");
  assert.equal(r.next.from, 0);
  assert.equal(r.next.progress, 0.4);
});

test("a use passes a mark once and moves the next one", () => {
  const r = milestonesPassed({ total: 52, count: 7 }, 4);
  assert.equal(r.milestone.id, "saved-50");
  assert.equal(r.next.id, "saved-100");
  assert.equal(milestonesPassed({ total: 56, count: 8 }, 4).milestone, null);
  // A use with no exact saving still counts as a use.
  const plain = milestonesPassed({ total: 30, count: 10 }, null);
  assert.equal(plain.milestone.id, "uses-10");
  assert.equal(plain.next.from, plain.next.progress);
});

test("with every mark reached there is no next one", () => {
  assert.equal(nextMilestone({ total: 1000, count: 100 }), null);
  assert.equal(milestonesPassed({ total: 1200, count: 120 }, 5).next, null);
  assert.equal(nextMilestone({ total: 45, count: 3 }).id, "saved-50");
});
