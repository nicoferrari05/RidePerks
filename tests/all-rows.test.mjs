// Supabase cuts every answer at 1000 rows without saying so (December 21,
// 2026): long lists are read page by page.
import { test } from "node:test";
import assert from "node:assert/strict";
import { allRows } from "../lib/platform/all-rows.ts";

const source = (n) => {
  const rows = Array.from({ length: n }, (_, i) => i);
  const asked = [];
  return {
    asked,
    page: async (from, to) => {
      asked.push([from, to]);
      return { data: rows.slice(from, Math.min(to + 1, from + 1000)), error: null };
    },
  };
};

test("reads every row past the first thousand, once each and in order", async () => {
  for (const n of [0, 1, 999, 1000, 1001, 2500]) {
    const s = source(n);
    const { data, error } = await allRows(s.page);
    assert.equal(error, null);
    assert.deepEqual(data, Array.from({ length: n }, (_, i) => i));
  }
});

test("a short list costs a single query", async () => {
  const s = source(40);
  await allRows(s.page);
  assert.deepEqual(s.asked, [[0, 999]]);
});

test("a failed page fails the whole read instead of giving a partial total", async () => {
  let n = 0;
  const { data, error } = await allRows(async (from) =>
    n++ ? { data: null, error: { message: "caída" } } : { data: Array(1000).fill(from), error: null },
  );
  assert.equal(data, null);
  assert.equal(error.message, "caída");
});
