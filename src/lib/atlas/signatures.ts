/** Each station's own movement, every one a fact of the work:
 *  Porto, the matching network's arcs carrying placements;
 *  Algés, the eighteen bars opening in the order the clock events recorded;
 *  Luxembourg, light along the rail and tram (decorative: no timetables);
 *  FEUP, the department building in amber and the walk from the metro.
 *  The helpers here are pure; buildSignatures turns them into three.js. */

import * as THREE from "three";
import { PLACEMENTS, type Station } from "./stations.ts";

export { BARS } from "./stations.ts";
/** one pass of the festival clock over the recorded hours */
export const FESTIVAL_LOOP_MS = 24_000;

/** one pulse's duration: 99 pulses make a pass of about a minute */
const PLACEMENT_MS = 600;
/** how far along its arc a candidate that is not placed gets */
const MISS_REACH = 0.7;

export function pulseAt(ms: number, count: number, periodMs: number) {
  const n = Math.floor(ms / periodMs);
  return { index: n % count, k: (ms - n * periodMs) / periodMs };
}

/** Porto: one pulse per position in production, `placed` of every `positions`
 *  landing (the others reach for a company and fall short). The landings are
 *  spread evenly through the pass, so the rhythm is the real ratio, 60 in 99. */
export function placementPulse(
  ms: number,
  arcCount: number,
  periodMs: number,
  { positions, placed }: { positions: number; placed: number } = PLACEMENTS,
) {
  const { index: slot, k } = pulseAt(ms, positions, periodMs);
  const lands = Math.floor(((slot + 1) * placed) / positions) > Math.floor((slot * placed) / positions);
  return { arc: slot % arcCount, k, lands };
}

export const barsLit = (hour: string, opened: readonly { bar: number; h: string }[]) =>
  opened.filter((o) => o.h <= hour).length;

export function festivalHour(ms: number, hours: readonly { h: string }[], loopMs: number) {
  const k = (ms % loopMs) / loopMs;
  return hours[Math.min(hours.length - 1, Math.floor(k * hours.length))].h;
}

export function along(line: readonly (readonly [number, number])[], s: number): [number, number] {
  const seg: number[] = [];
  let total = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const d = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]);
    seg.push(d);
    total += d;
  }
  let left = Math.min(1, Math.max(0, s)) * total;
  for (let i = 0; i < seg.length; i++) {
    if (left <= seg[i] || i === seg.length - 1) {
      const k = seg[i] ? Math.min(1, left / seg[i]) : 0;
      return [line[i][0] + (line[i + 1][0] - line[i][0]) * k, line[i][1] + (line[i + 1][1] - line[i][1]) * k];
    }
    left -= seg[i];
  }
  return [line[0][0], line[0][1]];
}

export type SignatureCtx = {
  scene: THREE.Scene;
  /** scene-space points of each Porto arc, in drawing order */
  arcs: THREE.Vector3[][];
  /** scene-space positions of the 18 bar lights (the plan's lit nodes; lit by count, in a fixed order) */
  bars: THREE.Vector3[];
  /** scene-space polylines of Luxembourg rail and tram, once loaded */
  luxLines: () => THREE.Vector3[][];
  colors: { accent: string; ink: string; window: string };
  hours: { h: string; n: number }[];
  opened: { bar: number; h: string }[];
  onClock: (hour: string | null) => void;
};

export function buildSignatures(ctx: SignatureCtx) {
  const group = new THREE.Group();
  ctx.scene.add(group);
  const dot = (c: string, size: number) => new THREE.PointsMaterial({ color: c, size, sizeAttenuation: false, transparent: true });
  // Porto: one bright head travelling along the arc being "placed"
  const head = new THREE.Points(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3()]), dot(ctx.colors.accent, 7));
  const headMat = head.material as THREE.PointsMaterial;
  head.frustumCulled = false; // its one point moves; the bounding sphere stays where it was built
  // Algés: 18 lights; at each hour as many are lit as bars had opened by then
  // (barsLit), always filling in the same fixed order: the data gives the count,
  // not which bar opened when, so the order is schematic
  const barGeo = new THREE.BufferGeometry().setFromPoints(ctx.bars);
  const barCol = new Float32Array(ctx.bars.length * 3);
  barGeo.setAttribute("color", new THREE.BufferAttribute(barCol, 3));
  const barMat = new THREE.PointsMaterial({ size: 6, sizeAttenuation: false, vertexColors: true, transparent: true });
  const bars = new THREE.Points(barGeo, barMat);
  bars.renderOrder = 3; // over the plan's paper, which is drawn after the opaque pass
  // Luxembourg: a few lights running along the lines
  const RUNNERS = 24;
  const runners = new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(Array.from({ length: RUNNERS }, () => new THREE.Vector3())),
    dot(ctx.colors.window, 4),
  );
  const runPos = runners.geometry.getAttribute("position") as THREE.BufferAttribute;
  runners.frustumCulled = false;
  group.add(head, bars, runners);
  const on = new THREE.Color(ctx.colors.accent); // amber, as the plan's nodes always were
  const off = new THREE.Color(ctx.colors.ink).multiplyScalar(0.5);

  return {
    group,
    update(ms: number, id: Station["id"]): boolean {
      head.visible = id === "porto";
      bars.visible = id === "alges";
      runners.visible = id === "luxembourg" && ctx.luxLines().length > 0;
      if (id === "porto" && ctx.arcs.length) {
        const { arc, k, lands } = placementPulse(ms, ctx.arcs.length, PLACEMENT_MS);
        const a = ctx.arcs[arc];
        // a placement runs the whole arc in amber; a miss stops short, in faint ink
        const p = a[Math.min(a.length - 1, Math.floor(k * (a.length - 1) * (lands ? 1 : MISS_REACH)))];
        headMat.color.copy(lands ? on : off);
        (head.geometry.getAttribute("position") as THREE.BufferAttribute).setXYZ(0, p.x, p.y, p.z);
        head.geometry.getAttribute("position").needsUpdate = true;
        ctx.onClock(null);
        return true;
      }
      if (id === "alges") {
        const hour = festivalHour(ms, ctx.hours, FESTIVAL_LOOP_MS);
        const lit = barsLit(hour, ctx.opened);
        for (let i = 0; i < ctx.bars.length; i++) (i < lit ? on : off).toArray(barCol, i * 3);
        barGeo.getAttribute("color").needsUpdate = true;
        ctx.onClock(hour);
        return true;
      }
      if (id === "luxembourg") {
        const lines = ctx.luxLines();
        if (!lines.length) return false;
        for (let r = 0; r < RUNNERS; r++) {
          const line = lines[(r * 7919) % lines.length];
          const s = (ms / 9000 + r / RUNNERS) % 1;
          // ponytail: maps each line to 2D and scans it for the nearest vertex's height every frame
          // (24 lines, a few hundred vertices); precompute per line if a profile ever shows it
          const [x, y] = along(line.map((v) => [v.x, v.y] as [number, number]), s);
          let z = line[0].z;
          let best = Infinity;
          for (const v of line) {
            const d = (v.x - x) ** 2 + (v.y - y) ** 2;
            if (d < best) [best, z] = [d, v.z];
          }
          runPos.setXYZ(r, x, y, z + 0.01);
        }
        runPos.needsUpdate = true;
        ctx.onClock(null);
        return true;
      }
      ctx.onClock(null);
      return false;
    },
    dispose() {
      ctx.scene.remove(group);
      for (const o of [head, bars, runners]) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    },
  };
}
