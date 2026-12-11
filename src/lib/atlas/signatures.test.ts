import { test } from "node:test";
import assert from "node:assert/strict";
import { placementPulse, pulseAt, barsLit, festivalHour, along } from "./signatures.ts";

test("pulses walk the arcs in turn", () => {
  assert.deepEqual(pulseAt(0, 10, 1000), { index: 0, k: 0 });
  assert.deepEqual(pulseAt(1500, 10, 1000), { index: 1, k: 0.5 });
  assert.equal(pulseAt(10_000, 10, 1000).index, 0);
});

test("bars open in their recorded order", () => {
  const opened = [{ bar: 1, h: "2026-07-09T14" }, { bar: 2, h: "2026-07-09T15" }, { bar: 3, h: "2026-07-10T15" }];
  assert.equal(barsLit("2026-07-09T13", opened), 0);
  assert.equal(barsLit("2026-07-09T15", opened), 2);
  assert.equal(barsLit("2026-07-11T23", opened), 3);
});

test("the festival clock loops over the recorded hours", () => {
  const hours = [{ h: "A" }, { h: "B" }, { h: "C" }, { h: "D" }];
  assert.equal(festivalHour(0, hours, 4000), "A");
  assert.equal(festivalHour(2500, hours, 4000), "C");
  assert.equal(festivalHour(4000, hours, 4000), "A");
});

test("along walks a line by length", () => {
  const l = [[0, 0], [10, 0], [10, 10]] as [number, number][];
  assert.deepEqual(along(l, 0), [0, 0]);
  assert.deepEqual(along(l, 0.5), [10, 0]);
  assert.deepEqual(along(l, 0.75), [10, 5]);
  assert.deepEqual(along(l, 1), [10, 10]);
});

test("Porto's pulses land 60 times in every 99, spread through the pass", () => {
  const landings = Array.from({ length: 99 }, (_, i) => placementPulse(i * 600, 40, 600).lands);
  assert.equal(landings.filter(Boolean).length, 60);
  // spread, not bunched: 39 of 99 miss, never more than two in a row
  let run = 0, worst = 0;
  for (const l of landings) { run = l ? 0 : run + 1; worst = Math.max(worst, run); }
  assert.ok(worst <= 2);
  // the reduced-motion still frame (23999 ms, set in scene.ts) must be a landing, not a miss
  assert.ok(placementPulse(23_999, 40, 600).lands);
  // the pass repeats
  assert.equal(placementPulse(99 * 600, 40, 600).lands, landings[0]);
  assert.equal(placementPulse(5 * 600, 40, 600).arc, 5);
});
