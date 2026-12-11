import * as THREE from "three";
import { flight, type View } from "./flight.ts";
import { stationTimeline } from "./timeline.ts";
import { sunPosition } from "./sun.ts";
import { isNight } from "./night.ts";
import { unproject, scaleAt } from "./project.ts";
import { parseRelief, reliefGeometry, heightAt, type Relief } from "./terrain.ts";
import { sunVector } from "./engrave.ts";
import { parseLayers, buildLayers, type BuiltLayers, type LayerColors } from "./layers.ts";
import { stations, band, reliefStyle, local, ORIGIN, type Station } from "./stations.ts";
import { portoParishes, coast, borders, luxembourg, plateToLonLat, algesVenue, feupBuildings, type Ring } from "./geo.ts";
import { buildSignatures, FESTIVAL_LOOP_MS } from "./signatures.ts";
import { fifthPhase, fifthStop, lens } from "./fifth.ts";
import { easePress } from "../ease.ts";
import algesHours from "./alges-hours.json";
import { companies, candidates, edges, sampleEdge } from "../plate-network";
import { PLATE_W, PLATE_H, nodes as bars, stages, opsContainer, perimeter } from "../nosalive-plate";

/** The atlas. Everything here is driven by one number, progress: 0 is the hero
 *  over Porto, 1 the city hall, 2 Algés, 3 Luxembourg, 4 FEUP, 5 the fifth place
 *  (fifth.ts), and fractions are flights between them. The page decides progress
 *  (from the scroll); this module only turns it into an image, and only draws
 *  when something changed. */

export type Readout = {
  lon: number;
  lat: number;
  widthKm: number;
  bearing: number;
  sun: { altitude: number; azimuth: number };
  station: Station;
  at: Date;
  /** the progress this frame was drawn at (tweened), for what the page draws over it */
  progress: number;
  /** Algés only: the festival clock's hour, ISO local ("2026-07-09T15"), while it runs */
  clock?: string;
};

export type AtlasHandle = {
  /** cut: go there at once, no tween (a reload deep in the page, an arrival) */
  setProgress(p: number, cut?: boolean): void;
  /** fly to a station (a case page's fixed place), whatever the scroll says */
  goto(p: number): void;
  setPointer(nx: number, ny: number): void;
  /** a case cover's lift of the light (0 = the home's); the home claims with 0 */
  setLift(k: number): void;
  /** no page wants the atlas, or the tab is hidden: no frames until it shows again */
  setVisible(visible: boolean): void;
  dispose(): void;
};

/** The page's tokens, as colours: the scene cannot read CSS from a worker. */
export type AtlasPalette = LayerColors & { low: string; high: string; ambient: string };
export type Colors = { ink: string; accent: string; bg: string; field: string; atlas: AtlasPalette };

/** Where a name stands on the canvas this frame, in CSS pixels. */
export type LabelState = { text: string; opacity: number; x: number; y: number; flip: boolean; accent?: boolean };

/** The scene itself, with no DOM: it runs in a worker where the browser allows. */
export type AtlasCore = AtlasHandle & {
  setSize(width: number, height: number): void;
};

export type Opts = {
  progress?: number;
  /** a fixed time for the sun (verification); otherwise the clock, re-read each minute */
  now?: Date;
  /** reduced motion: no intro, no pointer tilt */
  still?: boolean;
  onReadout?: (r: Readout) => void;
  /** called once the first frame with the relief is on screen */
  onFirstFrame?: () => void;
  /** station 0 only: Porto's relief and network, nothing else loaded or built.
   *  For screens with no flights, where the rest would never be seen. */
  solo?: boolean;
  /** the light's lift at mount (see setLift), so a cover's first frame is already lit */
  lift?: number;
  /** called if the intro ran below MIN_FPS: this machine should get the plate */
  onSlow?: () => void;
};

type Env = Opts & {
  width: number;
  height: number;
  dpr: number;
  colors: Colors;
  onLabels?: (l: LabelState[]) => void;
};

const VFOV = 30;
const INTRO_MS = 1100;
const SETTLE_MS = 450;
const MIN_FPS = 45;
const ORBIT_DEG = 3;

// a worker has requestAnimationFrame in Chrome and Firefox; elsewhere, a timer
const nextFrame = (f: FrameRequestCallback): number =>
  typeof requestAnimationFrame === "function" ? requestAnimationFrame(f) : (setTimeout(() => f(performance.now()), 16) as unknown as number);
const cancelFrame = (id: number) => (typeof cancelAnimationFrame === "function" ? cancelAnimationFrame(id) : clearTimeout(id));

export async function createAtlas(canvas: HTMLCanvasElement | OffscreenCanvas, opts: Env): Promise<AtlasCore | undefined> {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  } catch {
    return undefined; // no WebGL: the SVG engraving stands
  }
  renderer.setClearColor(0x000000, 0);
  const dpr = opts.dpr;
  renderer.setPixelRatio(dpr);
  const size = { width: Math.max(1, opts.width), height: Math.max(1, opts.height) };

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(VFOV, 1, 0.01, 10000);

  // ---- relief ----
  const allReliefs = ["porto", "alges", "luxembourg", "base"] as const;
  const reliefNames = opts.solo ? allReliefs.slice(0, 1) : allReliefs;
  const loaded = await Promise.all(
    reliefNames.map(async (n) => {
      const res = await fetch(`/atlas/${n}.bin`);
      if (!res.ok) throw new Error(`atlas relief ${n}: ${res.status}`);
      return [n, parseRelief(await res.arrayBuffer())] as const;
    }),
  ).catch(() => undefined);
  if (!loaded) {
    renderer.dispose();
    return undefined;
  }
  const reliefs = Object.fromEntries(loaded) as Record<(typeof allReliefs)[number], Relief>;

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const pal = opts.colors.atlas;
  // the ground: tinted from low to high, lit by the real sun (the intro fades it in)
  const groundMats: THREE.MeshLambertMaterial[] = [];
  const zScaleOf = (n: keyof typeof reliefStyle) => {
    const b = reliefs[n].bbox;
    return (scaleAt((b.south + b.north) / 2) / 1000) * reliefStyle[n].exaggeration;
  };
  // Porto's relief is lighter than the base under it: on the climb to the fifth place it
  // hands over to the base, or its tile reads as a loose rectangle
  let portoMat: THREE.MeshLambertMaterial | undefined;
  for (const n of reliefNames) {
    const r = reliefs[n];
    const g = reliefGeometry(r, reliefStyle[n].exaggeration, ORIGIN);
    const hs = g.getAttribute("aHeight");
    const lo = new THREE.Color(pal.low);
    const hi = new THREE.Color(pal.high);
    const tint = new THREE.Color();
    // the base and Porto carry an alpha too: their outer 8% fades out, so the tile
    // has no straight edges in flight (the grid is row-major, cols × rows); Porto's
    // read as a loose rectangle on the climb to the fifth place
    const faded = n === "base" || n === "porto";
    const ch = faded ? 4 : 3;
    const col = new Float32Array(hs.count * ch);
    // the sea in the relief is height 0: water to the horizon, past the end of
    // the extracts' water polygons
    const sea = new THREE.Color(pal.water);
    // Luxembourg's relief runs into its neighbours: the country stays lit, the
    // rest of the sheet drops back, so the station reads as a place, not a texture
    const pos = g.getAttribute("position");
    const inCountry = (x: number, y: number) => {
      const { lon, lat } = unproject(x + ORIGIN.x, y + ORIGIN.y);
      return luxembourg.some((ring) => {
        let inside = false;
        for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
          const [xa, ya] = ring[a];
          const [xb, yb] = ring[b];
          if (ya > lat !== yb > lat && lon < ((xb - xa) * (lat - ya)) / (yb - ya) + xa) inside = !inside;
        }
        return inside;
      });
    };
    for (let i = 0; i < hs.count; i++) {
      const h = hs.getX(i);
      if (h <= 0.5) tint.copy(sea);
      else tint.copy(lo).lerp(hi, Math.min(1, (n === "base" ? Math.sqrt(h / Math.max(1, r.maxM)) : h / Math.max(1, r.maxM))));
      if (n === "base" && h > 0.5) tint.multiplyScalar(0.85); // land reads against the sea, quieter than a station
      if (n === "luxembourg" && !inCountry(pos.getX(i), pos.getY(i))) tint.lerp(lo, 0.75).multiplyScalar(0.55);
      col.set([tint.r, tint.g, tint.b], i * ch);
      if (ch === 4) {
        const x = (i % r.cols) + 0.5;
        const y = Math.floor(i / r.cols) + 0.5;
        const edge = Math.min(x, r.cols - x) / r.cols / 0.08;
        const t = Math.min(1, edge, Math.min(y, r.rows - y) / r.rows / 0.08);
        col[i * 4 + 3] = t * t * (3 - 2 * t);
      }
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, ch));
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: !opts.still, opacity: opts.still ? 1 : 0 });
    groundMats.push(m);
    if (n === "porto") portoMat = m;
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true;
    if (n === "base") {
      // the plate under everything: drawn first, never tested or written to depth, so its
      // exaggerated hills can't hide the station reliefs or the context lines
      m.depthTest = false;
      m.depthWrite = false;
      mesh.renderOrder = -1;
    }
    if (faded) {
      // the faded edge blends even once the ground turns opaque after the intro:
      // custom blending keeps the material in the opaque pass (drawn first, on the
      // cleared canvas), premultiplied like the canvas itself
      Object.assign(m, {
        blending: THREE.CustomBlending,
        premultipliedAlpha: true,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      });
    }
    scene.add(mesh);
  }

  // the Tagus runs past the end of Algés's relief: a sea-level plane under the
  // station carries the water to the horizon (land stands above it)
  const seaMat = new THREE.MeshLambertMaterial({ color: pal.water, transparent: true }); // transparent pass, after the base
  if (!opts.solo) {
    const ag = stations.find((x) => x.id === "alges")!;
    const c = local(ag.lon, ag.lat);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), seaMat);
    sea.position.set(c.x, c.y, -0.004);
    scene.add(sea);
  }

  // ---- light: the real sun over the station in focus, and the sky ----
  const sky = new THREE.HemisphereLight(pal.ambient, pal.ambient, 0.7);
  const sunLight = new THREE.DirectionalLight(0xffffff, 2.6);
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.002;
  scene.add(sky, sunLight, sunLight.target);

  const groundZ = (n: keyof typeof reliefStyle, lon: number, lat: number) =>
    heightAt(reliefs[n], lon, lat) * zScaleOf(n);

  // ---- lines: parishes, Luxembourg, coast, borders ----
  const inkLine = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.6 });
  const faintLine = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.35 });
  const amberLine = new THREE.LineBasicMaterial({ transparent: true, opacity: 1 });
  const edgeLine = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.9 });
  const addRing = (ring: Ring, mat: THREE.LineBasicMaterial, drape?: keyof typeof reliefStyle, lift = 0.004) => {
    const pts = ring.map(([lon, lat]) => {
      const p = local(lon, lat);
      return new THREE.Vector3(p.x, p.y, (drape ? groundZ(drape, lon, lat) : 0) + lift);
    });
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
    scene.add(line);
    return line;
  };
  for (const p of portoParishes) addRing(p.ring, inkLine, "porto");
  if (!opts.solo) for (const r of luxembourg) addRing(r, inkLine, "luxembourg", 0.02);
  // the outlines are simplified to ~3 km: right from a flight's height, wrong
  // over a city, so they only appear once the view is wide
  const contextLine = new THREE.LineBasicMaterial({ transparent: true, opacity: 0 });
  // the borders' own: they leave before the fifth place's dot, where a country's
  // outline would read as a destination
  const borderLine = new THREE.LineBasicMaterial({ transparent: true, opacity: 0 });
  // the graticule's own material: the same line, with a per-vertex alpha for its faded ends
  const gridLine = new THREE.LineBasicMaterial({ transparent: true, opacity: 0, vertexColors: true });
  if (!opts.solo) {
    // the graticule: whole degrees from Portugal to Luxembourg, the flight's ruler
    // each line fades out over its last 1.5°, like the base relief's edge: no straight ends in flight
    const addGrid = (ring: Ring) => {
      const pts: THREE.Vector3[] = [];
      const alpha: number[] = [];
      ring.forEach(([lon, lat], i) => {
        const p = local(lon, lat);
        pts.push(new THREE.Vector3(p.x, p.y, 0.004));
        const t = Math.min(1, Math.min(i, ring.length - 1 - i) * 0.5 / 1.5);
        alpha.push(t * t * (3 - 2 * t));
      });
      const g = new THREE.BufferGeometry().setFromPoints(pts);
      g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(alpha.flatMap((a) => [1, 1, 1, a])), 4));
      scene.add(new THREE.Line(g, gridLine));
    };
    for (let lon = -10; lon <= 8; lon++) {
      const ring: Ring = [];
      for (let lat = 36.5; lat <= 51; lat += 0.5) ring.push([lon, lat]);
      addGrid(ring);
    }
    for (let lat = 37; lat <= 51; lat++) {
      const ring: Ring = [];
      for (let lon = -10.5; lon <= 8.5; lon += 0.5) ring.push([lon, lat]);
      addGrid(ring);
    }
    for (const r of coast) addRing(r, contextLine).renderOrder = 3; // over the fifth place's dot
    for (const r of borders) addRing(r, borderLine);
  }

  // ---- the platform's network over Porto, from fig. 0's geometry ----
  const [a, b, c, d, e, f] = plateToLonLat;
  const plateLocal = (x: number, y: number) => {
    const lon = a * x + b * y + c;
    const lat = d * x + e * y + f;
    const p = local(lon, lat);
    return { ...p, z: groundZ("porto", lon, lat) };
  };
  const PIN = 0.42; // km above the ground
  const network = new THREE.Group();
  scene.add(network);
  const arcs: THREE.Line[] = [];
  for (const ed of edges) {
    const pts = sampleEdge(ed.from, ed.to, ed.bend, 40).map((q, i, all) => {
      const g = plateLocal(q.x, q.y);
      const s = i / (all.length - 1);
      return new THREE.Vector3(g.x, g.y, g.z + PIN + Math.sin(Math.PI * s) * 0.28);
    });
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ed.amber ? amberLine : edgeLine);
    arcs.push(line);
    network.add(line);
  }
  const dotTexture = (square: boolean) => {
    const cv = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(32, 32) : Object.assign(document.createElement("canvas"), { width: 32, height: 32 });
    const ctx = cv.getContext("2d") as CanvasRenderingContext2D;
    ctx.fillStyle = "#fff";
    if (square) ctx.fillRect(6, 6, 20, 20);
    else {
      ctx.beginPath();
      ctx.arc(16, 16, 11, 0, Math.PI * 2);
      ctx.fill();
    }
    return new THREE.CanvasTexture(cv);
  };
  const nodeMat = (square: boolean) =>
    new THREE.PointsMaterial({ size: square ? 11 : 10, sizeAttenuation: false, map: dotTexture(square), transparent: true, alphaTest: 0.5 });
  const companyMat = nodeMat(true);
  const candidateMat = nodeMat(false);
  const stems: THREE.Vector3[] = [];
  const nodesOf = (list: { x: number; y: number }[]) =>
    list.map((n) => {
      const g = plateLocal(n.x, n.y);
      stems.push(new THREE.Vector3(g.x, g.y, g.z), new THREE.Vector3(g.x, g.y, g.z + PIN));
      return new THREE.Vector3(g.x, g.y, g.z + PIN);
    });
  network.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(nodesOf(companies)), companyMat));
  network.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(nodesOf(candidates)), candidateMat));
  network.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(stems), faintLine));

  // ---- OpenStreetMap layers: water, streets, rail, buildings, the city hall ----
  // Loaded when the camera comes within about a station of them and released
  // when it leaves, so a visit pays only for the places it reaches.
  const layerFiles = [
    { file: "porto", relief: "porto", near: [0, 1] },
    { file: "alges", relief: "alges", near: [2] },
    { file: "feup", relief: "porto", near: [4] },
    { file: "luxembourg", relief: "luxembourg", near: [3] },
  ] as const;
  const builtLayers = new Map<string, BuiltLayers | "loading">();
  // a phone's band waits until the page has settled before it adds the city
  let layersReady = !opts.solo;
  const syncLayers = () => {
    if (!layersReady) return;
    for (const f of layerFiles) {
      if (opts.solo && f.file !== "porto") continue;
      const d = Math.min(...f.near.map((i) => Math.abs(progress - i)));
      const have = builtLayers.get(f.file);
      if (d < 1.2 && !have) {
        builtLayers.set(f.file, "loading");
        fetch(`/atlas/${f.file}-layers.bin`)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
          .then((buf) => {
            if (disposed || builtLayers.get(f.file) !== "loading") return;
            const parsed = parseLayers(buf);
            if (f.file === "luxembourg") luxLines = railLines(parsed);
            const built = buildLayers(parsed, {
              at: local,
              groundZ: (lon, lat) => groundZ(f.relief, lon, lat),
              zScale: zScaleOf(f.relief),
              colors: f.file === "luxembourg" ? { ...pal, rail: opts.colors.ink } : pal, // Luxembourg rail in ink, the tram in amber
              // the country's relief is coarse for its 108 km view: stand the lines
              // 30 m off it (the outline stands at 20), or the relief hides them in pieces
              railLift: f.file === "luxembourg" ? 0.03 : undefined,
              shadows: !opts.solo,
              fade: true,
            });
            builtLayers.set(f.file, built);
            built.setNight(isNight(sun.altitude));
            scene.add(built.group);
            invalidate();
          })
          .catch(() => builtLayers.delete(f.file)); // the relief stands without them
      } else if (d > 2.2 && have && have !== "loading") {
        scene.remove(have.group);
        have.dispose();
        builtLayers.delete(f.file);
        if (f.file === "luxembourg") luxLines = [];
      }
    }
  };

  // ---- Algés: the festival plan, held over the ground it describes ----
  // On the ground, OpenStreetMap's outline of the Passeio Marítimo. Above it, the
  // case study's plan as a sheet: stylised, so it floats instead of pretending to
  // be surveyed. Its long side follows the promenade; stems tie it to the ground.
  const paperMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.88, depthWrite: false, side: THREE.DoubleSide });
  const barLights: THREE.Vector3[] = [];
  const ghostMat = nodeMat(false);
  ghostMat.opacity = 0.4;
  ghostMat.alphaTest = 0.1;
  const sheet = new THREE.Group();
  if (!opts.solo) {
    addRing(algesVenue, inkLine, "alges");
    const SHEET_KM = 1.5;
    const LIFT = 0.2;
    const k = SHEET_KM / PLATE_W;
    const lon0 = algesVenue.reduce((s, p) => s + p[0], 0) / algesVenue.length;
    const lat0 = algesVenue.reduce((s, p) => s + p[1], 0) / algesVenue.length;
    const c = local(lon0, lat0);
    const g = groundZ("alges", lon0, lat0);
    const far = algesVenue.reduce((m, p) => (Math.hypot(p[0] - algesVenue[0][0], p[1] - algesVenue[0][1]) > Math.hypot(m[0] - algesVenue[0][0], m[1] - algesVenue[0][1]) ? p : m));
    const a0 = local(algesVenue[0][0], algesVenue[0][1]);
    const a1 = local(far[0], far[1]);
    let ang = Math.atan2(a1.y - a0.y, a1.x - a0.x);
    if (Math.cos(ang) < 0) ang += Math.PI; // the plate reads left to right, west to east
    sheet.position.set(c.x, c.y, g + LIFT);
    sheet.rotation.z = ang;
    const P = (x: number, y: number, z = 0.002) => new THREE.Vector3((x - PLATE_W / 2) * k, (PLATE_H / 2 - y) * k, z);
    const loop = (pts: THREE.Vector3[], mat: THREE.LineBasicMaterial) => {
      const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), mat);
      l.renderOrder = 2;
      sheet.add(l);
    };
    const rect = (x: number, y: number, w: number, h: number) => [P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)];
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(SHEET_KM, PLATE_H * k), paperMat);
    paper.renderOrder = 1;
    sheet.add(paper);
    loop(rect(0, 0, PLATE_W, PLATE_H), faintLine);
    loop(perimeter.map(([x, y]) => P(x, y)), inkLine);
    for (const st of stages) loop(rect(st.x, st.y, st.w, st.h), faintLine);
    loop(rect(opsContainer.x, opsContainer.y, opsContainer.w, opsContainer.h), amberLine);
    const points = (lit: boolean, mat: THREE.PointsMaterial) => {
      const pts = new THREE.Points(new THREE.BufferGeometry().setFromPoints(bars.filter((n) => n.lit === lit).map((n) => P(n.x, n.y, 0.004))), mat);
      pts.renderOrder = 3;
      sheet.add(pts);
    };
    points(false, ghostMat);
    scene.add(sheet);
    // stems from the sheet's corners down to the ground
    sheet.updateMatrixWorld();
    // the eighteen lit nodes (the bars in the database) are the signature's lights
    for (const n of bars) if (n.lit) barLights.push(P(n.x, n.y, 0.004).applyMatrix4(sheet.matrixWorld));
    const stemPts: THREE.Vector3[] = [];
    for (const corner of rect(0, 0, PLATE_W, PLATE_H)) {
      const top = corner.clone().applyMatrix4(sheet.matrixWorld);
      const geo = unproject(top.x + ORIGIN.x, top.y + ORIGIN.y);
      stemPts.push(top, new THREE.Vector3(top.x, top.y, groundZ("alges", geo.lon, geo.lat)));
    }
    const stemLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(stemPts), faintLine);
    sheet.userData.stems = stemLines;
    scene.add(stemLines);
  }

  // ---- the fifth place: the sheet turns into a solid amber dot, with the coast
  // and the year's places engraved on it in dark. The dot is drawn here, not cut
  // by the page's mask, so it and its engraving always reach the screen in the
  // same frame (the mask arrives from another thread) ----
  const dotMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthTest: false, depthWrite: false });
  const dotFill = new THREE.Mesh(new THREE.CircleGeometry(1, 96), dotMat);
  const fifthAt = local(fifthStop.lon, fifthStop.lat);
  dotFill.position.set(fifthAt.x, fifthAt.y, 0);
  dotFill.renderOrder = 2;
  dotFill.visible = false;
  if (!opts.solo) scene.add(dotFill);

  // ---- the year's four places as points, seen once the camera is high ----
  const yearMat = new THREE.PointsMaterial({ size: 5, sizeAttenuation: false, map: dotTexture(false), transparent: true, alphaTest: 0.1, depthTest: false });
  const year = new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(
      stations.slice(1, 5).map((s) => {
        const p = local(s.lon, s.lat);
        return new THREE.Vector3(p.x, p.y, 0.05);
      }),
    ),
    yearMat,
  );
  year.renderOrder = 4;
  year.visible = false;
  if (!opts.solo) scene.add(year);

  // ---- signatures: each station's own movement (signatures.ts) ----
  // Luxembourg's rail and tram in scene space, the longest first: the runners
  // need lines long enough to be seen moving from the station's height
  let luxLines: THREE.Vector3[][] = [];
  const railLines = (l: ReturnType<typeof parseLayers>) =>
    (["rail", "light_rail", "tram"] as const)
      .flatMap((k) => l.layers[k]?.rings ?? [])
      .map((ring) => {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i < ring.length; i += 2) {
          const p = local(ring[i], ring[i + 1]);
          pts.push(new THREE.Vector3(p.x, p.y, groundZ("luxembourg", ring[i], ring[i + 1]) + 0.03)); // on the lines (railLift)
        }
        return pts;
      })
      .map((pts) => ({ pts, len: pts.reduce((m, q, i) => (i ? m + q.distanceTo(pts[i - 1]) : 0), 0) }))
      .sort((x, y) => y.len - x.len)
      .slice(0, 24)
      .map((x) => x.pts);
  let clock: string | null = null;
  let lastReadout: Readout | undefined;
  const sigs = buildSignatures({
    scene,
    arcs: arcs.map((l) => {
      const a = l.geometry.getAttribute("position");
      return Array.from({ length: a.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(a, i));
    }),
    bars: barLights,
    luxLines: () => luxLines,
    colors: { accent: opts.colors.accent, ink: opts.colors.ink, window: pal.window },
    hours: algesHours.hours,
    opened: algesHours.opened,
    onClock: (hour) => {
      if (opts.still || hour === clock) return; // reduced motion: the clock stays hidden
      clock = hour;
      if (lastReadout) opts.onReadout?.({ ...lastReadout, clock: hour ?? undefined });
    },
  });
  // FEUP: the department's building in amber (OSM way 207355096, "Electrotecnia &
  // Informática (I)", where DEI is), and the walk to it from the metro
  const feupSig = new THREE.Group();
  const walkMat = new THREE.LineDashedMaterial({ color: opts.colors.ink, dashSize: 0.012, gapSize: 0.008 });
  if (!opts.solo) {
    const dei = feupBuildings.find((b) => b.ring[0][0] === -8.595511 && b.ring[0][1] === 41.178462);
    if (dei) {
      const lon0 = dei.ring[0][0];
      const lat0 = dei.ring[0][1];
      const built = buildLayers(
        { origin: [lon0, lat0], bbox: [lon0, lat0, lon0, lat0], layers: { landmark: { rings: [Float64Array.from(dei.ring.flat())], attr: [10.5] } } },
        { at: local, groundZ: (lon, lat) => groundZ("porto", lon, lat), zScale: zScaleOf("porto"), colors: { ...pal, landmark: opts.colors.accent } },
      );
      // lit from within a little, so it still reads amber when the sun is down
      const m = built.landmark!.material as THREE.MeshLambertMaterial;
      m.emissive.set(opts.colors.accent).multiplyScalar(0.3);
      feupSig.add(built.group);
      feupSig.userData.dispose = built.dispose;
    }
    // ponytail: hand-picked, not routed: the station node (railway=station "Pólo
    // Universitário", Geofabrik portugal extract; porto.gpkg has no points), its north
    // entrance, Rua Doutor Roberto Frias and the campus footway past building B (porto
    // extract), building I's south face. Route it on the footways if it ever matters.
    const walk: Ring = [
      [-8.6036568, 41.1746021],
      [-8.6036594, 41.1752015],
      [-8.6000191, 41.1751417],
      [-8.5991554, 41.1778437],
      [-8.5979304, 41.1773025],
      [-8.5973983, 41.1773009],
      [-8.5958, 41.17785],
      [-8.5952, 41.17797],
    ];
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i + 1 < walk.length; i++) {
      const [lo0, la0] = walk[i];
      const [lo1, la1] = walk[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(lo1 - lo0, la1 - la0) / 0.00025)); // ~25 m, draped
      for (let k = 0; k <= n; k++) {
        if (k === 0 && i > 0) continue;
        const lon = lo0 + ((lo1 - lo0) * k) / n;
        const lat = la0 + ((la1 - la0) * k) / n;
        const p = local(lon, lat);
        pts.push(new THREE.Vector3(p.x, p.y, groundZ("porto", lon, lat) + 0.004));
      }
    }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), walkMat);
    line.computeLineDistances();
    feupSig.add(line);
    scene.add(feupSig);
  }

  // ---- names: a few mono labels in the page's own type, pinned to the ground ----
  // Positions: the city hall and FEUP from OpenStreetMap; the venue from its
  // polygon; Luxembourg at the station's own centre.
  type Label = { text: string; at: THREE.Vector3; station: Station["id"][]; accent?: boolean };
  const labels: Label[] = [];
  const addLabel = (text: string, lon: number, lat: number, rel: keyof typeof reliefStyle, only: Station["id"][], lift = 0.05, accent = false) => {
    if (opts.solo) return; // the phone band is too small for names; its readout says Porto
    const p = local(lon, lat);
    labels.push({ text, at: new THREE.Vector3(p.x, p.y, groundZ(rel, lon, lat) + lift), station: only, accent });
  };
  // the city hall's tower top (70 m), where the amber landmark stands
  addLabel("Câmara Municipal do Porto", -8.61066, 41.14988, "porto", ["porto"], 70 * zScaleOf("porto"), true);
  addLabel("FEUP", -8.5963, 41.1779, "porto", ["porto", "feup"], 0.14); // above the roofs
  if (!opts.solo) {
    const vLon = algesVenue.reduce((a, q) => a + q[0], 0) / algesVenue.length;
    const vLat = algesVenue.reduce((a, q) => a + q[1], 0) / algesVenue.length;
    addLabel("NOS Alive · Passeio Marítimo de Algés", vLon, vLat, "alges", ["alges"], 0.45);
    const lux = stations.find((x) => x.id === "luxembourg")!;
    addLabel("Luxembourg", lux.lon, lux.lat, "luxembourg", ["luxembourg"], 0.3);
  }
  const v = new THREE.Vector3();
  const placeLabels = (here: Station["id"], near: number) => {
    if (labels.length === 0) return;
    camera.updateMatrixWorld(); // project() reads the matrix render() would only refresh later
    opts.onLabels?.(
      labels.map((l) => {
        v.copy(l.at).project(camera);
        const on = l.station.includes(here) && v.z < 1 && Math.hypot(v.x, v.y) < 0.7;
        // the page puts the name right of its point in the left half, left of it in the right half
        return { text: l.text, opacity: on ? (l.accent ? Math.max(0, (near - 0.4) / 0.6) : near) : 0, x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height, flip: v.x > 0, accent: l.accent };
      }),
    );
  };

  // ---- colours from the tokens of the zone the atlas stands in ----
  const ink = new THREE.Color(opts.colors.ink);
  const amber = new THREE.Color(opts.colors.accent);
  const night = new THREE.Color(opts.colors.bg);
  const applyTheme = (c: Colors) => {
    ink.set(c.ink);
    amber.set(c.accent);
    night.set(c.bg);
    dotMat.color.set(c.field); // amber as structure, not as ink
    inkLine.color.copy(ink);
    faintLine.color.copy(ink);
    contextLine.color.copy(ink);
    borderLine.color.copy(ink);
    gridLine.color.copy(ink);
    amberLine.color.copy(amber);
    yearMat.color.copy(amber);
    edgeLine.color.copy(ink);
    companyMat.color.copy(ink);
    candidateMat.color.copy(ink);
    paperMat.color.set(c.bg);
    ghostMat.color.copy(ink);
    invalidate();
  };

  // ---- sun ----
  let sunNow = opts.now ?? new Date();
  let sun = sunPosition(sunNow, stations[0].lat, stations[0].lon);
  let lift = opts.lift ?? 0;
  let liftTo = lift;
  let liftTween: { from: number; start: number } | null = null;
  const updateSun = (st: Station) => {
    if (!opts.now) sunNow = new Date();
    sun = sunPosition(sunNow, st.lat, st.lon);
    // below the horizon: the engraver's north-west light, and no shadows
    const dir = sunVector(sun);
    const t = local(st.lon, st.lat);
    const tz = groundZ(st.relief, st.lon, st.lat);
    sunLight.target.position.set(t.x, t.y, tz);
    sunLight.position.set(t.x + dir.x * 20, t.y + dir.y * 20, tz + dir.z * 20);
    // shadows only where there are buildings to cast them, over the station in focus
    sunLight.castShadow = !opts.solo && sun.altitude > 2 && st.id !== "luxembourg" && st.id !== "fifth";
    const half = st.w * 0.75;
    Object.assign(sunLight.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 60 });
    sunLight.shadow.camera.updateProjectionMatrix();
    // at night the city goes dark, so the lit windows are what you see
    const night = isNight(sun.altitude);
    sunLight.intensity = (night ? 0.35 : 2.6) * (1 + lift * 0.5);
    sky.intensity = (night ? 0.25 : 0.7) * (1 + lift);
    for (const b of builtLayers.values()) if (b !== "loading") b.setNight(night);
  };
  const sunTimer = opts.now ? undefined : setInterval(() => {
    updateSun(current);
    invalidate();
  }, 60_000);

  // ---- camera ----
  const views: View[] = stations.map((s) => ({ ...local(s.lon, s.lat), w: s.w }));
  // a phone's band never flies: it stands at the city hall, river and tower in view
  let progress = opts.solo ? 1 : (opts.progress ?? 0);
  let tween: { from: number; to: number; start: number } | null = null;
  let current = stations[0];
  // the fifth place's lens belongs to the scroll: a case page's flight passes without it
  let lensOn = true;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  const place = () => {
    const leg = opts.solo ? { from: 0, to: 0, t: 0, dwell: true, orbit: 0 } : stationTimeline(progress, stations.length);
    const A = opts.solo ? band : stations[leg.from];
    const B = opts.solo ? band : stations[leg.to];
    const view = opts.solo
      ? { ...local(band.lon, band.lat), w: band.w }
      : leg.dwell
        ? views[leg.from]
        : flight(views[leg.from], views[leg.to]).at(leg.t);
    const t = leg.t;
    current = t < 0.5 ? A : B;
    const lift = leg.dwell ? 1 : Math.min(1, (2.5 * Math.max(A.w, B.w)) / view.w);
    // the stop is never frozen: a slow drift of a few degrees with the scroll
    const drift = opts.still ? 0 : leg.orbit * ORBIT_DEG;
    const tilt = (A.tilt + (B.tilt - A.tilt) * t) * lift + pointer.y * 2.5;
    const bearing = A.bearing + (B.bearing - A.bearing) * t + drift + pointer.x * 3;
    const aspect = Math.max(0.3, size.width / size.height);
    camera.aspect = aspect;
    const hfov = 2 * Math.atan(Math.tan((VFOV * Math.PI) / 360) * aspect);
    const { e } = fifthPhase(progress);
    const L = lensOn && !opts.solo && e > 0 ? lens(e, size.width, size.height) : null;
    const dist = view.w / (L?.scale ?? 1) / 2 / Math.tan(hfov / 2);
    if (L) camera.setViewOffset(size.width, size.height, 0, L.offsetY, size.width, size.height);
    else camera.clearViewOffset();
    const geo = unproject(view.x + ORIGIN.x, view.y + ORIGIN.y);
    const rel = current.relief;
    const tz = groundZ(rel, geo.lon, geo.lat);
    const tr = (tilt * Math.PI) / 180;
    const br = (bearing * Math.PI) / 180;
    camera.position.set(
      view.x - Math.sin(br) * Math.sin(tr) * dist,
      view.y - Math.cos(br) * Math.sin(tr) * dist,
      tz + Math.cos(tr) * dist,
    );
    camera.up.set(Math.sin(br), Math.cos(br), 0);
    camera.lookAt(view.x, view.y, tz);
    camera.near = dist * 0.02;
    camera.far = dist * 20;
    camera.updateProjectionMatrix();
    updateSun(current);
    lastLeg = leg;
    if (!leg.dwell) clock = null;
    lastReadout = {
      lon: geo.lon,
      lat: geo.lat,
      widthKm: view.w,
      bearing: ((bearing % 360) + 360) % 360,
      sun,
      station: current,
      at: sunNow,
      progress,
    };
    opts.onReadout?.(clock ? { ...lastReadout, clock } : lastReadout);
    // on the climb to the fifth place the coast comes in early: it frames the
    // city's relief, which alone reads as a loose rectangle
    const climb = !opts.solo && leg.from === 4 && !leg.dwell;
    if (portoMat && introStart < 0) portoMat.opacity = climb ? 1 - Math.min(1, Math.max(0, (view.w - 15) / 40)) : 1;
    const wide = Math.min(1, Math.max(0, climb ? (view.w - 15) / 100 : (view.w - 40) / 160));
    const shrunk = L ? e : 0;
    // inside the dot the grid would be noise; the coast has to carry the sheet
    gridLine.opacity = 0.4 * wide * (1 - shrunk);
    contextLine.opacity = (0.4 + 0.5 * shrunk) * wide;
    // gone by the time the sheet is whole
    borderLine.opacity = progress > 4 ? 0.4 * wide * Math.max(0, 1 - view.w / 1500) : 0.4 * wide;
    borderLine.visible = borderLine.opacity > 0;
    // as the dot fills with amber, what is drawn on it turns from light to dark
    const filled = shrunk * shrunk;
    dotMat.opacity = filled;
    dotFill.visible = filled > 0;
    // the circle inscribed in the slot at the stop's width: under the lens it
    // lands exactly on the mask's dot (a hair inside, for a crisp edge)
    dotFill.scale.setScalar((view.w / 2) * Math.min(1, size.height / size.width) * 0.985);
    contextLine.color.copy(ink).lerp(night, filled);
    yearMat.color.copy(amber).lerp(night, filled);
    yearMat.size = 5 + 5 * filled;
    yearMat.opacity = progress > 4 ? Math.min(1, Math.max(0, (view.w - 300) / 700)) : 0;
    year.visible = yearMat.opacity > 0;
    contextLine.visible = gridLine.visible = wide > 0;
    // the network belongs to Porto: it stands only near the Porto stations
    network.visible = leg.dwell && view.w < 60 && current.relief === "porto";
    // names only once the camera is down near a station
    const settle = leg.dwell ? Math.min(1, (1 - Math.abs(leg.orbit)) / 0.3) : 0;
    placeLabels(current.id, (introStart >= 0 ? 0 : 1) * settle);
    // the plan belongs to Algés: it is only legible from near the ground
    sheet.visible = leg.dwell && view.w < 12 && current.id === "alges";
    syncLayers();
    // the city layers and the Tagus plane read only at street scale; pulled
    // out between stations they were stray lines over an empty plate
    // the city stands only while the camera rests: it comes in after the stop
    // and leaves before the lift-off, so a flight never drags stray lines
    for (const [file, b] of builtLayers) {
      if (b === "loading") continue;
      const f = layerFiles.find((x) => x.file === file)!;
      // except on the last climb, where the city stays under the camera while it
      // is still big enough to see: bare relief there looked like a failed load
      b.group.visible = (leg.dwell || (climb && view.w < 10)) && (f.near as readonly number[]).includes(leg.from);
    }
    seaMat.visible = leg.dwell && current.id === "alges";
    if (sheet.userData.stems) sheet.userData.stems.visible = sheet.visible;
    sigs.group.visible = leg.dwell;
    feupSig.visible = (leg.dwell && current.id === "feup") || (climb && view.w < 10);
  };

  // ---- drawing on demand ----
  let dirty = true;
  let raf = 0;
  let introStart = opts.still ? -1 : performance.now();
  let disposed = false;
  let first = true;
  let introFrames = 0;
  let lastLeg: ReturnType<typeof stationTimeline> | undefined;
  let hidden = false;
  let sigOn = false;
  // the signature's own clock starts when the camera comes to rest at a station,
  // so a reader arriving at Algés sees the bars open from the first hour
  let sigKey: Station["id"] | null = null;
  let t0 = 0;
  // Algés changes only once per recorded hour: a timer wakes the next frame then
  const HOUR_MS = FESTIVAL_LOOP_MS / algesHours.hours.length;
  let tick: ReturnType<typeof setTimeout> | undefined;
  // reduced motion: one fixed moment, the end of the festival loop (every bar open)
  const STILL_MS = 24_000 - 1;
  function invalidate() {
    dirty = true;
    if (!raf) raf = nextFrame(frame);
  }
  function frame(now: number) {
    raf = 0;
    let animating = false;
    if (introStart >= 0) {
      const k = easePress((now - introStart) / INTRO_MS);
      for (const m of groundMats) m.opacity = k;
      const drawn = Math.max(0, Math.min(1, ((now - introStart) / INTRO_MS - 0.35) / 0.65));
      for (const l of arcs) l.geometry.setDrawRange(0, Math.ceil(41 * easePress(drawn)));
      introFrames++;
      if (k >= 1 && drawn >= 1) {
        for (const m of groundMats) Object.assign(m, { transparent: false, needsUpdate: true }); // opaque again

        // the intro is the only continuous run, so it doubles as the frame-rate probe
        if ((introFrames * 1000) / (now - introStart) < MIN_FPS) opts.onSlow?.();
        introStart = -1;
        dirty = true; // one more frame, now with the names
      } else animating = true;
    }
    if (liftTween) {
      // the light eases between a page's lift and the next one's, with the same easing as the camera
      const k = easePress((now - liftTween.start) / SETTLE_MS);
      lift = liftTween.from + (liftTo - liftTween.from) * k;
      updateSun(current);
      if (k >= 1) liftTween = null;
      else animating = true;
      dirty = true;
    }
    if (tween) {
      const k = easePress((now - tween.start) / SETTLE_MS);
      progress = tween.from + (tween.to - tween.from) * k;
      if (k >= 1) tween = null;
      else animating = true;
      dirty = true;
    }
    if (!opts.still) {
      pointer.x += (pointer.tx - pointer.x) * 0.12;
      pointer.y += (pointer.ty - pointer.y) * 0.12;
      if (Math.abs(pointer.tx - pointer.x) + Math.abs(pointer.ty - pointer.y) > 0.001) animating = true;
    }
    // a signature keeps the frames coming while the camera rests at its station
    const sigLive = !opts.still && !hidden && !!lastLeg?.dwell && sigOn;
    let moving = false;
    if (dirty || animating || sigLive) {
      if (dirty || animating) place();
      const key = lastLeg?.dwell ? current.id : null;
      if (key !== sigKey) {
        sigKey = key;
        t0 = now;
      }
      sigOn = !!lastLeg?.dwell && sigs.update(opts.still ? STILL_MS : now - t0, current.id);
      moving = sigOn && !opts.still && !hidden;
      renderer.render(scene, camera);
      dirty = false;
      if (first) {
        first = false;
        opts.onFirstFrame?.();
        if (!layersReady)
          setTimeout(() => {
            layersReady = true;
            syncLayers();
          }, 4000);
      }
    }
    if (animating) raf = nextFrame(frame);
    else if (moving && current.id === "alges") {
      clearTimeout(tick);
      tick = setTimeout(() => {
        tick = undefined;
        if (!raf) raf = nextFrame(frame);
      }, Math.ceil(HOUR_MS - ((now - t0) % HOUR_MS)) + 1);
    } else if (moving) raf = nextFrame(frame);
  }

  const resize = () => {
    renderer.setSize(size.width, size.height, false);
    invalidate();
  };
  // Compile every shader before the first frame, off the main thread where the
  // driver allows (KHR_parallel_shader_compile); done inside the first render it
  // blocked a phone for over a second.
  {
    renderer.setSize(size.width, size.height, false);
    place();
    await renderer.compileAsync(scene, camera);
    if (introStart >= 0) introStart = performance.now();
  }
  applyTheme(opts.colors);
  updateSun(current);
  resize();

  return {
    setSize(width: number, height: number) {
      size.width = Math.max(1, width);
      size.height = Math.max(1, height);
      resize();
    },
    setProgress(p: number, cut = false) {
      if (opts.solo) return; // the band stands still
      lensOn = true;
      if (opts.still || cut) {
        tween = null;
        progress = p;
      } else if (p !== (tween ? tween.to : progress)) {
        tween = { from: progress, to: p, start: performance.now() };
      } else return;
      invalidate();
    },
    goto(p: number) {
      if (opts.solo) return;
      lensOn = false;
      tween = { from: progress, to: p, start: performance.now() };
      invalidate();
    },
    setVisible(visible: boolean) {
      hidden = !visible;
      if (visible) invalidate();
    },
    setLift(k: number) {
      if (k === liftTo) return;
      liftTo = k;
      if (opts.still || first) {
        // nothing on screen to ease from: reduced motion, or the first frame is still to come
        lift = k;
        liftTween = null;
        updateSun(current);
      } else liftTween = { from: lift, start: performance.now() };
      invalidate();
    },
    setPointer(nx: number, ny: number) {
      if (opts.still) return;
      pointer.tx = Math.max(-1, Math.min(1, nx));
      pointer.ty = Math.max(-1, Math.min(1, ny));
      invalidate();
    },
    dispose() {
      cancelFrame(raf);
      clearTimeout(tick);
      if (sunTimer) clearInterval(sunTimer);
      scene.traverse((o) => {
        const g = (o as THREE.Mesh).geometry;
        if (g) g.dispose();
      });
      disposed = true;
      sigs.dispose();
      feupSig.userData.dispose?.();
      walkMat.dispose();
      for (const b of builtLayers.values()) if (b !== "loading") b.dispose();
      for (const m of [...groundMats, seaMat, inkLine, faintLine, contextLine, borderLine, gridLine, amberLine, edgeLine, companyMat, candidateMat, paperMat, ghostMat, yearMat, dotMat]) m.dispose();
      renderer.dispose();
    },
  };
}
