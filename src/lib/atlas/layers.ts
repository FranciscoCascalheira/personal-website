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
