import { test } from "node:test";
import assert from "node:assert/strict";
import { readingAt } from "./influences-scene.ts";

test("the tape head reads nothing before the tape, then every cell in order", () => {
  assert.equal(readingAt(0.5, 41), null);
  assert.equal(readingAt(0.88, 41), 0);
  assert.equal(readingAt(1, 41), 40);
  const seen = new Set<number>();
  for (let p = 0.88; p <= 1.0001; p += 0.0005) seen.add(readingAt(Math.min(1, p), 41)!);
  assert.equal(seen.size, 41);
});
