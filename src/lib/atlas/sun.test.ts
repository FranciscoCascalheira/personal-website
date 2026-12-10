import { test } from "node:test";
import assert from "node:assert/strict";
import { sunPosition } from "./sun.ts";

const PORTO = { lat: 41.1496, lon: -8.6109 };
const near = (a: number, b: number, tol: number) =>
  assert.ok(Math.abs(a - b) <= tol, `${a} not within ${tol} of ${b}`);

test("summer solstice, solar noon in Porto: altitude 90 - lat + 23.44", () => {
  const s = sunPosition(new Date("2026-06-21T12:36:00Z"), PORTO.lat, PORTO.lon);
  near(s.altitude, 72.29, 0.5);
  near(s.azimuth, 180, 3);
});

test("equinox, solar noon: altitude 90 - lat", () => {
  const s = sunPosition(new Date("2026-03-20T12:42:00Z"), PORTO.lat, PORTO.lon);
  near(s.altitude, 48.85, 0.8);
});

test("winter morning: sun low in the south-east", () => {
  const s = sunPosition(new Date("2026-12-21T09:30:00Z"), PORTO.lat, PORTO.lon);
  assert.ok(s.altitude > 0 && s.altitude < 15, `altitude ${s.altitude}`);
  assert.ok(s.azimuth > 120 && s.azimuth < 150, `azimuth ${s.azimuth}`);
});

test("midnight: below the horizon", () => {
  const s = sunPosition(new Date("2026-12-10T00:30:00Z"), PORTO.lat, PORTO.lon);
  assert.ok(s.altitude < -40);
});
