import { test } from "node:test";
import assert from "node:assert/strict";
import { lifespan } from "./influence-dates.ts";
import { influences } from "./influences.ts";

test("years after Christ", () => assert.deepEqual(lifespan("1912–1954"), { from: 1912, to: 1954 }));
test("circa", () => assert.deepEqual(lifespan("c. 1524–1580"), { from: 1524, to: 1580 }));
test("both before Christ", () => assert.deepEqual(lifespan("c. 428–348 BC"), { from: -428, to: -348 }));
test("BC without circa", () => assert.deepEqual(lifespan("70–19 BC"), { from: -70, to: -19 }));
test("across the era", () => assert.deepEqual(lifespan("c. 4 BC–AD 65"), { from: -4, to: 65 }));
test("a century", () => assert.deepEqual(lifespan("c. 8th century BC"), { from: -800, to: -701 }));
test("living", () => assert.deepEqual(lifespan("b. 1938"), { from: 1938, to: null }));
test("every figure on the map parses, in order of birth within reason", () => {
  for (const f of influences) {
    const l = lifespan(f.dates);
    assert.ok(Number.isFinite(l.from), `${f.id}: ${f.dates}`);
    assert.ok(l.to === null || l.to > l.from, `${f.id}: ${f.dates}`);
  }
});
