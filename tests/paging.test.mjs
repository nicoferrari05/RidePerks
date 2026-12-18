// Beneficios in pages (December 18, 2026): newest first, every item exactly
// once across the pages, and a benefit added or removed while someone
// scrolls neither repeats nor skips another.
import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeCursor, pageAfter, pageLimit, PAGE_MAX, PAGE_SIZE } from "../lib/platform/paging.ts";

const at = (minutes) => new Date(Date.UTC(2026, 11, 1) + minutes * 60_000).toISOString();
const item = (n, minutes = n) => ({ id: "b" + String(n).padStart(4, "0"), created_at: at(minutes) });

function walk(items, limit) {
  const seen = [];
  let cursor = null;
  let pages = 0;
  do {
    const page = pageAfter(items, cursor, limit);
    seen.push(...page.items.map((x) => x.id));
    cursor = page.next;
    pages++;
    assert.ok(pages < 1000, "never ends");
  } while (cursor);
  return { seen, pages };
}

test("1,000 benefits in pages of 20: 50 pages, newest first, each once", () => {
  const items = Array.from({ length: 1000 }, (_, i) => item(i));
  const { seen, pages } = walk(items, 20);
  assert.equal(pages, 50);
  assert.equal(seen.length, 1000);
  assert.equal(new Set(seen).size, 1000);
  assert.equal(seen[0], "b0999");
  assert.equal(seen.at(-1), "b0000");
});

test("the last page says there is no more; an exact multiple too", () => {
  const items = Array.from({ length: 40 }, (_, i) => item(i));
  const first = pageAfter(items, null, 20);
  const second = pageAfter(items, first.next, 20);
  assert.equal(second.items.length, 20);
  assert.equal(second.next, null);
  const few = pageAfter(items.slice(0, 3), null, 20);
  assert.equal(few.items.length, 3);
  assert.equal(few.next, null);
  assert.deepEqual(pageAfter([], null, 20), { items: [], next: null });
});

test("benefits created at the same second keep one order (the id)", () => {
  const items = Array.from({ length: 45 }, (_, i) => item(i, 5));
  const { seen } = walk(items, 10);
  assert.equal(new Set(seen).size, 45);
  assert.deepEqual(seen, [...seen].sort().reverse());
});

test("a benefit added while scrolling doesn't repeat or skip anything", () => {
  const items = Array.from({ length: 60 }, (_, i) => item(i));
  const first = pageAfter(items, null, 20);
  // Someone publishes a new benefit, and another is paused, between pages.
  const changed = [item(9999, 10_000), ...items.filter((x) => x.id !== "b0030")];
  const second = pageAfter(changed, first.next, 20);
  const firstIds = new Set(first.items.map((x) => x.id));
  assert.ok(second.items.every((x) => !firstIds.has(x.id)));
  assert.equal(second.items[0].id, "b0039");
  assert.ok(!second.items.some((x) => x.id === "b0030"));
});

test("a broken cursor starts over; limits stay in range", () => {
  const items = Array.from({ length: 5 }, (_, i) => item(i));
  assert.equal(pageAfter(items, "nonsense", 20).items.length, 5);
  assert.equal(decodeCursor("1~x;drop"), null);
  assert.equal(pageLimit(null), PAGE_SIZE);
  assert.equal(pageLimit("0"), PAGE_SIZE);
  assert.equal(pageLimit("7"), 7);
  assert.equal(pageLimit("5000"), PAGE_MAX);
  assert.equal(pageLimit("abc"), PAGE_SIZE);
});
