import { test } from "node:test";
import assert from "node:assert/strict";
import { birthBits } from "./tape.ts";

test("writes the birth year in binary", () => {
  assert.equal(birthBits("1912–1954"), "11101111000");
  assert.equal(birthBits("b. 1946"), (1946).toString(2));
});

test("years before Christ carry a minus sign", () => {
  assert.equal(birthBits("c. 470–399 BC"), "−111010110");
});

test("a century is written by its first year", () => {
  assert.equal(birthBits("5th century BC"), "−" + (500).toString(2));
});
