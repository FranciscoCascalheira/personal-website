import { test } from "node:test";
import assert from "node:assert/strict";
import { isNight, mulberry32, windowsFor } from "./night.ts";

const square = (s: number) => [[0, 0], [s, 0], [s, s], [0, s], [0, 0]] as const;

test("night starts a little after sunset", () => {
  assert.equal(isNight(10), false);
  assert.equal(isNight(-2), false);
  assert.equal(isNight(-6), true);
});

test("the same seed lights the same windows", () => {
  const a = windowsFor(square(20), 15, mulberry32(7));
  const b = windowsFor(square(20), 15, mulberry32(7));
  assert.deepEqual(a, b);
});

test("taller buildings light more windows, a shed none", () => {
  assert.equal(windowsFor(square(20), 2, mulberry32(1)).length, 0);
  const low = windowsFor(square(20), 6, mulberry32(1)).length;
  const high = windowsFor(square(20), 30, mulberry32(1)).length;
  assert.ok(high > low * 2, `${low} vs ${high}`);
});

test("windows sit on the facade, on floors, capped", () => {
  const w = windowsFor(square(400), 120, mulberry32(3));
  assert.ok(w.length / 3 <= 120);
  for (let i = 0; i < w.length; i += 3) {
    const [x, y, z] = [w[i], w[i + 1], w[i + 2]];
    const onEdge = [x, y].some((v) => Math.abs(v) < 1e-6 || Math.abs(v - 400) < 1e-6);
    assert.ok(onEdge, `${x},${y} not on the facade`);
    assert.ok(z >= 3 && z <= 120 && Math.abs(z % 3) < 1e-6);
  }
});
