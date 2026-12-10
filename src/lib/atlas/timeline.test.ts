import { test } from "node:test";
import assert from "node:assert/strict";
import { stationTimeline, DWELL } from "./timeline.ts";

const N = 5;

test("rests on a station while its panel is centred", () => {
  for (const p of [1, 1 - DWELL / 2 + 1e-9, 1 + DWELL / 2 - 1e-9]) {
    const l = stationTimeline(p, N);
    assert.equal(l.dwell, true);
    assert.equal(l.from, 1);
    assert.equal(l.to, 1);
    assert.equal(l.t, 0);
  }
});

test("flies between stations over the rest of the leg", () => {
  const mid = stationTimeline(1.5, N);
  assert.equal(mid.dwell, false);
  assert.deepEqual([mid.from, mid.to], [1, 2]);
  assert.ok(Math.abs(mid.t - 0.5) < 1e-9);
  const start = stationTimeline(1 + DWELL / 2 + 1e-6, N);
  assert.ok(start.t < 1e-3 && start.from === 1 && start.to === 2);
  const end = stationTimeline(2 - DWELL / 2 - 1e-6, N);
  assert.ok(end.t > 1 - 1e-3 && end.to === 2);
});

test("clamps at both ends", () => {
  for (const p of [-3, 0]) assert.deepEqual(stationTimeline(p, N), { from: 0, to: 0, t: 0, dwell: true, orbit: stationTimeline(0, N).orbit });
  const last = stationTimeline(99, N);
  assert.equal(last.dwell, true);
  assert.equal(last.from, N - 1);
});

test("t only grows with progress inside a flight, so scrolling back retraces it", () => {
  let prev = -1;
  for (let p = 0.31; p < 0.69; p += 0.01) {
    const l = stationTimeline(p, N);
    assert.ok(l.t >= prev);
    prev = l.t;
  }
  // the same progress always gives the same leg, whichever way the reader came
  assert.deepEqual(stationTimeline(2.37, N), stationTimeline(2.37, N));
});

test("orbit is continuous over the whole journey", () => {
  let prev = stationTimeline(0, N).orbit;
  for (let p = 0; p <= N - 1; p += 0.001) {
    const o = stationTimeline(p, N).orbit;
    assert.ok(o >= -1 && o <= 1);
    assert.ok(Math.abs(o - prev) < 0.02, `jump at ${p.toFixed(3)}: ${prev} → ${o}`);
    prev = o;
  }
});
