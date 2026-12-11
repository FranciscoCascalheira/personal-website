import * as THREE from "three";
import { windowsFor, mulberry32 } from "./night.ts";

/** One station's layers, as written by scripts/atlas-data.py (`--layers`): water,
 *  buildings with their heights, landmarks, bridges, streets by rank and rail,
 *  from OpenStreetMap (ODbL) extracts. Format: uint32 n, n bytes of JSON header,
 *  then per layer uint16 ring lengths, int16 coordinates in q-metre units east and
 *  north of the header's origin (each ring's first vertex absolute, the rest
 *  deltas) and an optional uint16 per-ring attribute. The server sends it gzipped
 *  and the browser inflates it, so this reads plain bytes. */

export type LayerKind =
  | "water"
  | "building"
  | "landmark"
  | "bridge"
  | "road1"
  | "road2"
  | "road3"
  | "rail"
  | "light_rail"
  | "tram";

export type Layer = {
  /** each ring as [lon, lat, lon, lat, …] */
  rings: Float64Array[];
  /** buildings and landmarks: height in metres; water: 1 marks a hole of the outer ring before it */
  attr?: number[];
};

export type Layers = {
  origin: [number, number];
  bbox: [number, number, number, number];
  layers: Partial<Record<LayerKind, Layer>>;
};

type Head = {
  v: number;
  origin: [number, number];
  q: number;
  bbox: [number, number, number, number];
  layers: { kind: LayerKind; rings: number; verts: number; ringOff: number; coordOff: number; attrOff?: number }[];
};

export function parseLayers(buf: ArrayBuffer): Layers {
  const v = new DataView(buf);
  const n = v.getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Head;
  if (head.v !== 1) throw new Error(`atlas layers: version ${head.v}`);
  const base = 4 + n;
  const [lon0, lat0] = head.origin;
  // the same local metres the writer used (equirectangular about the origin)
  const kx = 111320 * Math.cos((lat0 * Math.PI) / 180);
  const ky = 110540;
  const out: Layers = { origin: head.origin, bbox: head.bbox, layers: {} };
  for (const L of head.layers) {
    const lens = new Uint16Array(buf.slice(base + L.ringOff, base + L.ringOff + L.rings * 2));
    const xy = new Int16Array(buf.slice(base + L.coordOff, base + L.coordOff + L.verts * 4));
    const rings: Float64Array[] = [];
    let k = 0;
    for (const len of lens) {
      const ring = new Float64Array(len * 2);
      let x = 0;
      let y = 0;
      for (let i = 0; i < len; i++, k++) {
        x += xy[k * 2];
        y += xy[k * 2 + 1];
        ring[i * 2] = lon0 + (x * head.q) / kx;
        ring[i * 2 + 1] = lat0 + (y * head.q) / ky;
      }
      rings.push(ring);
    }
    const layer: Layer = { rings };
    if (L.attrOff !== undefined) {
      const a = Array.from(new Uint16Array(buf.slice(base + L.attrOff, base + L.attrOff + L.rings * 2)));
      layer.attr = L.kind === "building" || L.kind === "landmark" ? a.map((d) => d / 10) : a;
    }
    out.layers[L.kind] = layer;
  }
  return out;
}

// ───────────────────────── building the meshes ─────────────────────────


export type LayerColors = {
  water: string;
  shore: string;
  building: string;
  roof: string;
  landmark: string;
  road: string;
  rail: string;
  tram: string;
  window: string;
  edge: string;
};

export type BuildOpts = {
  /** scene position of a longitude/latitude, in atlas km */
  at: (lon: number, lat: number) => { x: number; y: number };
  /** ground height at a longitude/latitude, in scene units */
  groundZ: (lon: number, lat: number) => number;
  /** metres to scene units, vertically */
  zScale: number;
  colors: LayerColors;
  /** cast and receive shadows (the sun's) */
  shadows?: boolean;
  /** lower the buildings towards the edge of the extract, so the city thins
   *  out into the relief instead of ending in a disc */
  fade?: boolean;
  /** how far rail and tram stand off the ground, in scene units: a coarse relief
   *  seen from far (a whole country) needs more than a city's, or the mesh's
   *  facets cover the line between its samples */
  railLift?: number;
};

export type Fade = { lon: number; lat: number; kx: number; ky: number; r: number };

/** Metres from the extract's centre to its farthest building, and the scale to get there. */
function fadeOf(l: Layers, layer: Layer): Fade {
  const [lon, lat] = l.origin;
  const kx = 111320 * Math.cos((lat * Math.PI) / 180);
  const ky = 110540;
  let r = 1;
  for (const ring of layer.rings) r = Math.max(r, Math.hypot((ring[0] - lon) * kx, (ring[1] - lat) * ky));
  return { lon, lat, kx, ky, r };
}

/** 1 inside the inner 60 % of the radius, falling to 0 at the edge. */
export const fadeAt = (f: Fade, lon: number, lat: number) => {
  const d = Math.hypot((lon - f.lon) * f.kx, (lat - f.lat) * f.ky) / f.r;
  const t = Math.min(1, Math.max(0, (1 - d) / 0.4));
  return t * t * (3 - 2 * t);
};

const LIFT = 0.0015; // km: just clear of the ground, so lines and water never z-fight it

function ringPoints(ring: Float64Array, o: BuildOpts) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < ring.length; i += 2) {
    const p = o.at(ring[i], ring[i + 1]);
    pts.push(new THREE.Vector2(p.x, p.y));
  }
  // closed rings repeat their first point; earcut wants it once
  if (pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-9) pts.pop();
  return pts;
}

/** Water: the sea and the rivers as filled polygons, holes honoured. */
function waterMesh(layer: Layer, o: BuildOpts) {
  const pos: number[] = [];
  const { rings, attr } = layer;
  for (let i = 0; i < rings.length; i++) {
    if (attr?.[i] === 1) continue;
    const outer = ringPoints(rings[i], o);
    const holes: THREE.Vector2[][] = [];
    for (let j = i + 1; j < rings.length && attr?.[j] === 1; j++) holes.push(ringPoints(rings[j], o));
    if (THREE.ShapeUtils.isClockWise(outer)) outer.reverse();
    for (const h of holes) if (!THREE.ShapeUtils.isClockWise(h)) h.reverse();
    const tris = THREE.ShapeUtils.triangulateShape(outer, holes);
    const all = outer.concat(...holes);
    for (const t of tris) for (const k of t) pos.push(all[k].x, all[k].y, LIFT * 0.5);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Buildings: walls and a flat roof per outline, standing on the ground at
 *  their first vertex, `attr` metres tall. */
function buildingGeometry(layer: Layer, o: BuildOpts, fade?: Fade) {
  const pos: number[] = [];
  const col: number[] = [];
  const wall = new THREE.Color(o.colors.building);
  const roof = new THREE.Color(o.colors.roof);
  const edges: number[] = [];
  layer.rings.forEach((ring, i) => {
    const pts = ringPoints(ring, o);
    if (pts.length < 3) return;
    if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    const k = fade ? fadeAt(fade, ring[0], ring[1]) : 1;
    if (k < 0.08) return;
    const zb = o.groundZ(ring[0], ring[1]) - 0.002; // sunk a little, so slopes leave no gap
    const zt = zb + 0.002 + (layer.attr?.[i] ?? 10) * k * o.zScale;
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k];
      const q = pts[(k + 1) % pts.length];
      pos.push(p.x, p.y, zb, q.x, q.y, zb, q.x, q.y, zt, p.x, p.y, zb, q.x, q.y, zt, p.x, p.y, zt);
      for (let n = 0; n < 6; n++) col.push(wall.r, wall.g, wall.b);
      edges.push(p.x, p.y, zt, q.x, q.y, zt);
    }
    for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) {
      for (const k of t) {
        pos.push(pts[k].x, pts[k].y, zt);
        col.push(roof.r, roof.g, roof.b);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const e = new THREE.BufferGeometry();
  e.setAttribute("position", new THREE.Float32BufferAttribute(edges, 3));
  return { g, e };
}

/** Lines laid on the ground: streets, bridges, rail. Long segments are cut so
 *  they follow the relief instead of cutting through it. */
function drapedLines(layer: Layer, o: BuildOpts, lift: number) {
  const pos: number[] = [];
  const STEP = 0.00025; // degrees, ~25 m
  for (const ring of layer.rings) {
    let plon = ring[0];
    let plat = ring[1];
    let pz = o.groundZ(plon, plat);
    for (let i = 2; i < ring.length; i += 2) {
      const lon = ring[i];
      const lat = ring[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(lon - plon, lat - plat) / STEP));
      const lon0 = plon;
      const lat0 = plat;
      for (let k = 1; k <= n; k++) {
        const a: number = lon0 + ((lon - lon0) * k) / n;
        const b: number = lat0 + ((lat - lat0) * k) / n;
        const z = o.groundZ(a, b);
        const p0 = o.at(plon, plat);
        const p1 = o.at(a, b);
        pos.push(p0.x, p0.y, pz + lift, p1.x, p1.y, z + lift);
        plon = a;
        plat = b;
        pz = z;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

const WINDOW_BUDGET = 60_000;

/** Lit windows for a building layer: points in scene units, on the same
 *  footprint, ground and height the walls use. Over budget, every other building goes dark. */
function windowPoints(layer: Layer, o: BuildOpts, fade?: Fade): Float32Array {
  const per: number[][] = [];
  let total = 0;
  layer.rings.forEach((ring, i) => {
    const k = fade ? fadeAt(fade, ring[0], ring[1]) : 1;
    const h = (layer.attr?.[i] ?? 10) * k;
    if (k < 0.08 || h < 3) return;
    const m: [number, number][] = [];
    for (let j = 0; j < ring.length; j += 2) {
      const p = o.at(ring[j], ring[j + 1]);
      m.push([p.x * 1000, p.y * 1000]); // scene km to metres
    }
    const zb = o.groundZ(ring[0], ring[1]);
    const w = windowsFor(m, h, mulberry32(i + 1));
    for (let j = 0; j < w.length; j += 3) {
      w[j] /= 1000;
      w[j + 1] /= 1000;
      w[j + 2] = zb + w[j + 2] * o.zScale;
    }
    per.push(w);
    total += w.length / 3;
  });
  // ponytail: thinning by parity halves a dense file at most; past ~120 000 points use a stride from the ratio
  const keep = total > WINDOW_BUDGET ? per.filter((_, i) => i % 2 === 0) : per;
  return Float32Array.from(keep.flat());
}

export type BuiltLayers = {
  group: THREE.Group;
  /** the Câmara and its tower, for a callout */
  landmark?: THREE.Mesh;
  setColors(c: LayerColors): void;
  /** light or darken the windows (the real sun is down); false when the file has none */
  setNight(on: boolean): void;
  /** lit window points, for the record */
  windowCount: number;
  dispose(): void;
};

export function buildLayers(l: Layers, o: BuildOpts): BuiltLayers {
  const group = new THREE.Group();
  const c = o.colors;
  const waterMat = new THREE.MeshLambertMaterial({ color: c.water, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const shoreMat = new THREE.LineBasicMaterial({ color: c.shore });
  const bldMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const lmMat = new THREE.MeshLambertMaterial({ color: c.landmark });
  const edgeMat = new THREE.LineBasicMaterial({ color: c.edge, transparent: true, opacity: 0.55 });
  const road = (op: number) => new THREE.LineBasicMaterial({ color: c.road, transparent: true, opacity: op });
  const roadMats = { road1: road(0.35), road2: road(0.6), road3: road(0.9), bridge: road(1) };
  const railMat = new THREE.LineBasicMaterial({ color: c.rail });
  const tramMat = new THREE.LineBasicMaterial({ color: c.tram });
  const winMat = new THREE.PointsMaterial({ color: c.window, size: 2, sizeAttenuation: false, transparent: true, opacity: 0.9 });
  const mats: THREE.Material[] = [winMat, waterMat, shoreMat, bldMat, lmMat, edgeMat, railMat, tramMat, ...Object.values(roadMats)];

  if (l.layers.water) {
    const w = new THREE.Mesh(waterMesh(l.layers.water, o), waterMat);
    w.receiveShadow = !!o.shadows;
    w.renderOrder = 1;
    group.add(w);
    // the shore, but not where the polygon was cut by the extract's box: that edge is no coast
    const [bw, bs, be, bn] = l.bbox;
    const EPS = 0.0002; // degrees, ~20 m
    const onBox = (lon: number, lat: number) =>
      Math.abs(lon - bw) < EPS || Math.abs(lon - be) < EPS || Math.abs(lat - bs) < EPS || Math.abs(lat - bn) < EPS;
    const shore: number[] = [];
    for (const ring of l.layers.water.rings) {
      for (let k = 0; k + 3 < ring.length; k += 2) {
        if (onBox(ring[k], ring[k + 1]) && onBox(ring[k + 2], ring[k + 3])) continue;
        const p = o.at(ring[k], ring[k + 1]);
        const q = o.at(ring[k + 2], ring[k + 3]);
        shore.push(p.x, p.y, LIFT, q.x, q.y, LIFT);
      }
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.Float32BufferAttribute(shore, 3));
    group.add(new THREE.LineSegments(sg, shoreMat));
  }
  for (const k of ["road1", "road2", "road3", "bridge"] as const) {
    const layer = l.layers[k];
    if (layer) group.add(new THREE.LineSegments(drapedLines(layer, o, k === "bridge" ? 0.012 : LIFT), roadMats[k]));
  }
  for (const k of ["rail", "light_rail", "tram"] as const) {
    const layer = l.layers[k];
    if (layer) group.add(new THREE.LineSegments(drapedLines(layer, o, o.railLift ?? LIFT * 2), k === "rail" ? railMat : tramMat));
  }
  let windows: THREE.Points | undefined;
  if (l.layers.building) {
    const { g, e } = buildingGeometry(l.layers.building, o, o.fade ? fadeOf(l, l.layers.building) : undefined);
    const m = new THREE.Mesh(g, bldMat);
    m.castShadow = m.receiveShadow = !!o.shadows;
    group.add(m, new THREE.LineSegments(e, edgeMat));
    const wp = windowPoints(l.layers.building, o, o.fade ? fadeOf(l, l.layers.building) : undefined);
    windows = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(wp, 3)), winMat);
    windows.visible = false;
    windows.frustumCulled = false;
    group.add(windows);
  }
  let landmark: THREE.Mesh | undefined;
  if (l.layers.landmark) {
    const { g } = buildingGeometry(l.layers.landmark, o);
    g.deleteAttribute("color");
    landmark = new THREE.Mesh(g, lmMat);
    landmark.castShadow = landmark.receiveShadow = !!o.shadows;
    landmark.position.z = 0.0008; // over its own outline in the building layer
    group.add(landmark);
  }
  return {
    group,
    landmark,
    windowCount: windows ? windows.geometry.getAttribute("position").count : 0,
    setNight(on) {
      if (windows) windows.visible = on;
    },
    setColors(n) {
      winMat.color.set(n.window);
      waterMat.color.set(n.water);
      shoreMat.color.set(n.shore);
      lmMat.color.set(n.landmark);
      edgeMat.color.set(n.edge);
      railMat.color.set(n.rail);
      tramMat.color.set(n.tram);
      for (const m of Object.values(roadMats)) m.color.set(n.road);
    },
    dispose() {
      group.traverse((x) => (x as THREE.Mesh).geometry?.dispose());
      for (const m of mats) m.dispose();
    },
  };
}
