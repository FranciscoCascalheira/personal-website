import { test } from "node:test";
import assert from "node:assert/strict";
import { SHEET, fifthStop, fifthPhase, dotOf, lens, fifthMask, vagueDeg, inDot, Q_BOX } from "./fifth.ts";
import { stations } from "./stations.ts";
import { stationTimeline } from "./timeline.ts";
import { flight } from "./flight.ts";
import { local } from "./stations.ts";
import { ATLAS_MASK } from "../screen.ts";

const near = (a: number, b: number, eps = 0.1) => assert.ok(Math.abs(a - b) <= eps, `${a} ≠ ${b}`);

test("the fifth stop is the last station, in the middle of the sheet", () => {
  assert.equal(stations.length, 6);
  assert.equal(stations[5], fifthStop);
  near(fifthStop.lat, 44.546, 0.001);
  assert.ok(fifthStop.lat > SHEET.south && fifthStop.lat < SHEET.north);
});

test("it flies there on the same timeline as every other place", () => {
  const mid = stationTimeline(4.5, 6);
  assert.deepEqual([mid.from, mid.to, mid.dwell], [4, 5, false]);
  near(mid.t, 0.5, 1e-9);
  const end = stationTimeline(5, 6);
  assert.deepEqual([end.from, end.dwell], [5, true]);
});

test("no heading: the camera barely leaves FEUP while a position can still be read", () => {
  const a = { ...local(stations[4].lon, stations[4].lat), w: stations[4].w };
  const f = flight(a, { ...local(fifthStop.lon, fifthStop.lat), w: fifthStop.w });
  for (let t = 0; t <= 1; t += 0.01) {
    const v = f.at(t);
    // while the readout shows digits, the centre stays within 5% of the view's width
    if (v.w < 500) assert.ok(Math.hypot(v.x - a.x, v.y - a.y) < 0.05 * v.w, `drifts at t=${t.toFixed(2)}`);
  }
});

test("the phases run in order and only forward", () => {
  assert.deepEqual(fifthPhase(4), { e: 0, k: 0, text: 0 });
  assert.equal(fifthPhase(4.7).e, 0);
  near(fifthPhase(4.82).e, 1, 1e-6);
  assert.equal(fifthPhase(4.84).k, 0);
  near(fifthPhase(4.895).k, 0.5, 1e-9);
  near(fifthPhase(4.95).k, 1, 1e-9);
  assert.equal(fifthPhase(4.949).text, 0);
  near(fifthPhase(5).text, 1, 1e-9);
  let prev = fifthPhase(4);
  for (let p = 4; p <= 5; p += 0.002) {
    const q = fifthPhase(p);
    assert.ok(q.e >= prev.e - 1e-6 && q.k >= prev.k);
    prev = q;
  }
});

test("the lens takes the oval to the dot, and does nothing before", () => {
  const d = dotOf(680, 692);
  near(d.x, 340);
  near(d.y, 562.2);
  near(d.r, 55.7);
  assert.deepEqual(lens(0, 680, 692), { scale: 1, offsetY: -0 });
  near(lens(1, 680, 692).scale, 0.1638, 0.001);
  near(lens(1, 680, 692).offsetY, -216.2);
});

test("the mask is the page's oval until the shrink, then closes on the dot", () => {
  assert.equal(fifthMask(4.5, 680, 692), ATLAS_MASK);
  assert.equal(fifthMask(5, 0, 0), ATLAS_MASK);
  const end = fifthMask(5, 680, 692);
  assert.ok(end.includes("55.7px 55.7px at 340.0px 562.2px"), end);
  assert.ok(end.includes("97.0%"), end);
});

test("coordinates lose decimals as the view widens", () => {
  const lat = (w: number) => vagueDeg(41.1779, "N", "S", w);
  assert.equal(lat(2.4), "41.1779° N");
  assert.equal(lat(30), "41.177?° N");
  assert.equal(lat(100), "41.17??° N");
  assert.equal(lat(200), "41.1???° N");
  assert.equal(lat(400), "41.????° N");
  assert.equal(lat(600), "??.????° ?");
  assert.equal(vagueDeg(-8.5963, "E", "W", 400), "8.????° W");
});

test("the year's places fall inside the static figure's dot", () => {
  for (const s of stations.slice(1, 5)) {
    const p = inDot(s.lon, s.lat);
    assert.ok(Math.hypot(p.x - Q_BOX.dot.x, p.y - Q_BOX.dot.y) < Q_BOX.dot.r, s.place);
  }
});
