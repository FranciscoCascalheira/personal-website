import { test } from "node:test";
import assert from "node:assert/strict";
import { flight, type View } from "./flight.ts";

const close = (a: View, b: View) =>
  assert.ok(Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6 && Math.abs(a.w - b.w) / b.w < 1e-6,
    JSON.stringify({ a, b }));

const porto: View = { x: -958.5, y: 5034.5, w: 12 };
const lux: View = { x: 682.4, y: 6380.3, w: 90 };

test("starts and ends on the two views", () => {
  const f = flight(porto, lux);
  close(f.at(0), porto);
  close(f.at(1), lux);
});

test("a long flight climbs to see both places", () => {
  const mid = flight(porto, lux).at(0.5);
  assert.ok(mid.w > 1000, `mid width ${mid.w}`);
});

test("zooming in place moves no centre and scales geometrically", () => {
  const f = flight(porto, { ...porto, w: 3 });
  const mid = f.at(0.5);
  assert.ok(Math.abs(mid.x - porto.x) < 1e-9);
  assert.ok(Math.abs(mid.w - 6) < 1e-6);
});

test("longer trips are longer", () => {
  const near = flight(porto, { ...porto, x: porto.x + 300 });
  assert.ok(flight(porto, lux).length > near.length);
});
