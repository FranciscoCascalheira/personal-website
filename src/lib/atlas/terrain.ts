import * as THREE from "three";
import { project, scaleAt } from "./project.ts";

/** One station's relief, as written by scripts/atlas-data.py: a 48-byte header
 *  (int32 cols, rows; float64 west, south, east, north; float32 offset, step)
 *  then cols*rows uint8 heights, rows north to south. The server sends it
 *  gzip-encoded and the browser inflates it, so this reads plain bytes. */
export type Relief = {
  cols: number;
  rows: number;
  bbox: { west: number; south: number; east: number; north: number };
  heights: Float32Array; // metres, row-major, north row first
  maxM: number;
};

export function parseRelief(buf: ArrayBuffer): Relief {
  const v = new DataView(buf);
  const cols = v.getInt32(0, true);
  const rows = v.getInt32(4, true);
  const bbox = {
    west: v.getFloat64(8, true),
    south: v.getFloat64(16, true),
    east: v.getFloat64(24, true),
    north: v.getFloat64(32, true),
  };
  const offset = v.getFloat32(40, true);
  const step = v.getFloat32(44, true);
  const q = new Uint8Array(buf, 48, cols * rows);
  const heights = new Float32Array(cols * rows);
  let maxM = 0;
  for (let i = 0; i < q.length; i++) {
    const h = offset + q[i] * step;
    heights[i] = h;
    if (h > maxM) maxM = h;
  }
  return { cols, rows, bbox, heights, maxM };
}

/** A grid mesh in atlas km (Web Mercator), placed at its true position so every
 *  station shares one plane and the camera can fly between them. Heights are
 *  scaled by the Mercator factor at the station's latitude, so the relief keeps
 *  its real proportion to the ground, then by `exaggeration`. The `aHeight`
 *  attribute keeps true metres for the contour lines; `aUv` drives the plate's
 *  vignette. */
export function reliefGeometry(
  r: Relief,
  exaggeration: number,
  origin: { x: number; y: number },
): THREE.BufferGeometry {
  const { cols, rows, bbox } = r;
  const midLat = (bbox.south + bbox.north) / 2;
  const zScale = (scaleAt(midLat) / 1000) * exaggeration; // metres → atlas km
  const pos = new Float32Array(cols * rows * 3);
  const hAttr = new Float32Array(cols * rows);
  const uv = new Float32Array(cols * rows * 2);
  for (let j = 0; j < rows; j++) {
    const lat = bbox.north - ((j + 0.5) / rows) * (bbox.north - bbox.south);
    for (let i = 0; i < cols; i++) {
      const lon = bbox.west + ((i + 0.5) / cols) * (bbox.east - bbox.west);
      const p = project(lon, lat);
      const k = j * cols + i;
      const h = r.heights[k];
      pos[k * 3] = p.x - origin.x;
      pos[k * 3 + 1] = p.y - origin.y;
      pos[k * 3 + 2] = h * zScale;
      hAttr[k] = h;
      uv[k * 2] = i / (cols - 1);
      uv[k * 2 + 1] = 1 - j / (rows - 1);
    }
  }
  const index: number[] = [];
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      index.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aHeight", new THREE.BufferAttribute(hAttr, 1));
  g.setAttribute("aUv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Height in metres at a longitude/latitude, bilinear; 0 outside the grid. */
export function heightAt(r: Relief, lon: number, lat: number): number {
  const { cols, rows, bbox } = r;
  const fx = ((lon - bbox.west) / (bbox.east - bbox.west)) * cols - 0.5;
  const fy = ((bbox.north - lat) / (bbox.north - bbox.south)) * rows - 0.5;
  if (fx < 0 || fy < 0 || fx > cols - 1 || fy > rows - 1) return 0;
  const i = Math.floor(fx);
  const j = Math.floor(fy);
  const tx = fx - i;
  const ty = fy - j;
  const at = (a: number, b: number) => r.heights[Math.min(b, rows - 1) * cols + Math.min(a, cols - 1)];
  return (
    at(i, j) * (1 - tx) * (1 - ty) +
    at(i + 1, j) * tx * (1 - ty) +
    at(i, j + 1) * (1 - tx) * ty +
    at(i + 1, j + 1) * tx * ty
  );
}
