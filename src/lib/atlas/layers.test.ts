import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { parseLayers, fadeAt } from "./layers.ts";

const read = (name: string) => {
  const b = gunzipSync(readFileSync(new URL(`../../../public/atlas/${name}-layers.bin`, import.meta.url)));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};

for (const name of ["porto", "feup", "alges"]) {
  test(`${name}: every vertex falls inside the station's box`, () => {
    const l = parseLayers(read(name));
    const [w, s, e, n] = l.bbox;
    let verts = 0;
    for (const layer of Object.values(l.layers)) {
      for (const ring of layer!.rings) {
        for (let i = 0; i < ring.length; i += 2) {
          const lon = ring[i];
          const lat = ring[i + 1];
          assert.ok(lon >= w - 1e-3 && lon <= e + 1e-3 && lat >= s - 1e-3 && lat <= n + 1e-3, `${lon},${lat} outside`);
          verts++;
        }
      }
    }
    assert.ok(verts > 1000, `only ${verts} vertices`);
    assert.ok(l.layers.water && l.layers.water.rings.length > 0, "no water");
    assert.ok(l.layers.building && l.layers.building.rings.length > 500, "too few buildings");
  });
}

test("porto: the Câmara is a landmark, with its 70 m tower", () => {
  const l = parseLayers(read("porto"));
  const lm = l.layers.landmark!;
  assert.equal(lm.rings.length, 2);
  assert.deepEqual([...lm.attr!].sort((a, b) => a - b), [30, 70]);
  // the outline sits on the city hall (OSM: -8.6107, 41.1502)
  const ring = lm.rings[0];
  assert.ok(Math.abs(ring[0] + 8.6107) < 0.002 && Math.abs(ring[1] - 41.1502) < 0.002);
});

test("buildings carry heights in metres; water carries hole flags", () => {
  const l = parseLayers(read("porto"));
  const h = l.layers.building!.attr!;
  assert.equal(h.length, l.layers.building!.rings.length);
  assert.ok(h.every((x) => x > 0 && x < 300));
  const water = l.layers.water!;
  assert.ok(!water.attr || water.attr.every((x) => x === 0 || x === 1));
});

test("buildings keep full height inside 60 % of the radius and vanish at its edge", () => {
  const f = { lon: 0, lat: 0, kx: 1000, ky: 1000, r: 1000 };
  assert.equal(fadeAt(f, 0, 0), 1);
  assert.equal(fadeAt(f, 0.5, 0), 1);
  assert.equal(fadeAt(f, 1, 0), 0);
  assert.ok(Math.abs(fadeAt(f, 0.8, 0) - 0.5) < 1e-9);
});

test("the Luxembourg file holds rail and tram only", () => {
  const L = parseLayers(read("luxembourg"));
  assert.deepEqual(Object.keys(L.layers).sort(), ["rail", "tram"]);
});
