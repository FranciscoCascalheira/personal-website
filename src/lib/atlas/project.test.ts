import { test } from "node:test";
import assert from "node:assert/strict";
import { project, unproject, scaleAt } from "./project.ts";

test("origin maps to origin", () => {
  const p = project(0, 0);
  assert.equal(p.x, 0);
  assert.ok(Math.abs(p.y) < 1e-9);
});

test("one degree of longitude at the equator is 111.32 km", () => {
  assert.ok(Math.abs(project(1, 0).x - 111.319) < 0.01);
});

test("round trip through Porto and Luxembourg", () => {
  for (const [lon, lat] of [[-8.6109, 41.1496], [6.13, 49.61]]) {
    const p = project(lon, lat);
    const back = unproject(p.x, p.y);
    assert.ok(Math.abs(back.lon - lon) < 1e-9 && Math.abs(back.lat - lat) < 1e-9);
  }
});

test("scale at 60° is 2", () => {
  assert.ok(Math.abs(scaleAt(60) - 2) < 1e-9);
});
