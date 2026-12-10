/** The city at night: when the real sun is down, windows light on the
 *  buildings' faces, more on taller ones. Deterministic per building, so the
 *  same window is lit at every visit. Pure: the scene turns the points into
 *  one THREE.Points per layer file. */

export const isNight = (altitudeDeg: number) => altitudeDeg < -4;

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FLOOR = 3;
const BAY = 7;
const LIT = 0.35;
const CAP = 120;

export function windowsFor(ring: readonly (readonly [number, number])[], heightM: number, rand: () => number): number[] {
  const out: number[] = [];
  for (let z = FLOOR; z <= heightM; z += FLOOR) {
    for (let i = 0; i + 1 < ring.length; i++) {
      const [x0, y0] = ring[i];
      const [x1, y1] = ring[i + 1];
      const len = Math.hypot(x1 - x0, y1 - y0);
      for (let s = BAY / 2; s < len; s += BAY) {
        if (rand() >= LIT) continue;
        const k = s / len;
        out.push(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, z);
        if (out.length / 3 >= CAP) return out;
      }
    }
  }
  return out;
}
