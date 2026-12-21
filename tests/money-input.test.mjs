import { test } from "node:test";
import assert from "node:assert/strict";
import { readAmount } from "../lib/platform/money-input.ts";

test("a purchase amount reads the same however it is typed", () => {
  for (const [typed, value] of [
    ["25", 25],
    ["25.50", 25.5],
    ["25,50", 25.5],
    ["25.5", 25.5],
    ["$ 1,250.50", 1250.5],
    ["1.250,50", 1250.5],
    ["1,250", 1250],
    ["1.250", 1250],
    ["12,345,678", 12345678],
    ["7.", 7],
    ["0.99", 0.99],
  ])
    assert.equal(readAmount(typed), value, typed);
  for (const bad of ["", null, "abc", "-5", "12,34,5", "1.2.3", ".", "1e5"]) assert.equal(readAmount(bad), null, String(bad));
});
