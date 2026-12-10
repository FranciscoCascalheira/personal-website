import * as THREE from "three";
import { flight, type View } from "./flight.ts";
import { sunPosition } from "./sun.ts";
import { unproject, scaleAt } from "./project.ts";
import { parseRelief, reliefGeometry, heightAt, type Relief } from "./terrain.ts";
import { createEngraveMaterial, setSun } from "./engrave.ts";
import { stations, reliefStyle, local, ORIGIN, type Station } from "./stations.ts";
import { portoParishes, coast, borders, luxembourg, plateToLonLat, feupBuildings, algesVenue, type Ring } from "./geo.ts";
import { companies, candidates, edges, sampleEdge } from "../plate-network";
import { PLATE_W, PLATE_H, nodes as bars, stages, opsContainer, perimeter } from "../nosalive-plate";

/** The atlas. Everything here is driven by one number, progress: 0 is Porto,
 *  1 Algés, 2 Luxembourg, 3 FEUP, and fractions are flights between them. The
 *  page decides progress (from the scroll); this module only turns it into an
 *  image, and only draws when something changed. */

export type Readout = {
  lon: number;
  lat: number;
  widthKm: number;
  bearing: number;
  sun: { altitude: number; azimuth: number };
  station: Station;
  at: Date;
};

export type AtlasHandle = {
  setProgress(p: number): void;
  setPointer(nx: number, ny: number): void;
  dispose(): void;
};

type Opts = {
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
  /** called if the intro ran below MIN_FPS: this machine should get the plate */
  onSlow?: () => void;
};

const VFOV = 30;
const INTRO_MS = 1100;
const SETTLE_MS = 450;
const MIN_FPS = 45;

// the house curve, cubic-bezier(0.22, 1, 0.36, 1), solved for x
function easePress(x: number): number {
  const t0 = Math.min(1, Math.max(0, x));
  const bez = (t: number, a: number, b: number) =>
    3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  let lo = 0,
    hi = 1,
    t = t0;
  for (let i = 0; i < 24; i++) {
    t = (lo + hi) / 2;
    if (bez(t, 0.22, 0.36) < t0) lo = t;
    else hi = t;
  }
  return bez(t, 1, 1);
}

function token(name: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return new THREE.Color(v || fallback);
}

const isNight = () => document.documentElement.getAttribute("data-theme") === "dark";

export async function mountAtlas(host: HTMLElement, opts: Opts = {}): Promise<AtlasHandle | undefined> {
  const canvas = document.createElement("canvas");
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  } catch {
    return undefined; // no WebGL: the SVG engraving stands
  }
  renderer.setClearColor(0x000000, 0);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(VFOV, 1, 0.01, 10000);

  // ---- relief ----
  const allReliefs = ["porto", "alges", "luxembourg"] as const;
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
    canvas.remove();
    return undefined;
  }
  const reliefs = Object.fromEntries(loaded) as Record<(typeof allReliefs)[number], Relief>;

  const materials: THREE.ShaderMaterial[] = [];
  const zScaleOf = (n: keyof typeof reliefStyle) => {
    const b = reliefs[n].bbox;
    return (scaleAt((b.south + b.north) / 2) / 1000) * reliefStyle[n].exaggeration;
  };
  for (const n of reliefNames) {
    const style = reliefStyle[n];
    const m = createEngraveMaterial({ relief: style.bend, contour: style.contour });
    m.uniforms.uDpr.value = dpr;
    materials.push(m);
    scene.add(new THREE.Mesh(reliefGeometry(reliefs[n], style.exaggeration, ORIGIN), m));
  }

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
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
  };
  for (const p of portoParishes) addRing(p.ring, inkLine, "porto");
  if (!opts.solo) for (const r of luxembourg) addRing(r, inkLine, "luxembourg", 0.02);
  // the outlines are simplified to ~3 km: right from a flight's height, wrong
  // over a city, so they only appear once the view is wide
  const contextLine = new THREE.LineBasicMaterial({ transparent: true, opacity: 0 });
  if (!opts.solo) {
    // the graticule: whole degrees from Portugal to Luxembourg, the flight's ruler
    for (let lon = -10; lon <= 8; lon++) addRing([[lon, 36.5], [lon, 51]], contextLine);
    for (let lat = 37; lat <= 51; lat++) {
      const ring: Ring = [];
      for (let lon = -10.5; lon <= 8.5; lon += 0.5) ring.push([lon, lat]);
      addRing(ring, contextLine);
    }
    for (const r of coast) addRing(r, contextLine);
    for (const r of borders) addRing(r, contextLine);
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
    const cv = document.createElement("canvas");
    cv.width = cv.height = 32;
    const ctx = cv.getContext("2d")!;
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

  // ---- FEUP, extruded from OpenStreetMap: walls engraved by the same sun, edges inked ----
  const buildingMat = createEngraveMaterial({ relief: 0.05, contour: 1e6 });
  buildingMat.uniforms.uDpr.value = dpr;
  materials.push(buildingMat);
  if (!opts.solo) {
    const pos: number[] = [];
    const hs: number[] = [];
    const edgesPts: THREE.Vector3[] = [];
    const zs = zScaleOf("porto");
    for (const bld of feupBuildings) {
      const ring = bld.ring.slice(0, -1);
      const [lon0, lat0] = ring[0];
      const base = heightAt(reliefs.porto, lon0, lat0);
      const top = base + bld.levels * 3.5;
      const pts = ring.map(([lon, lat]) => local(lon, lat));
      const zb = base * zs;
      const zt = top * zs;
      for (let k = 0; k < pts.length; k++) {
        const p = pts[k];
        const q = pts[(k + 1) % pts.length];
        pos.push(p.x, p.y, zb, q.x, q.y, zb, q.x, q.y, zt, p.x, p.y, zb, q.x, q.y, zt, p.x, p.y, zt);
        hs.push(base, base, top, base, top, top);
        edgesPts.push(new THREE.Vector3(p.x, p.y, zt), new THREE.Vector3(q.x, q.y, zt));
        edgesPts.push(new THREE.Vector3(p.x, p.y, zb), new THREE.Vector3(p.x, p.y, zt));
      }
      const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, p.y)));
      const roof = new THREE.ShapeGeometry(shape);
      const rp = roof.getAttribute("position");
      const ri = roof.getIndex();
      const idx = ri ? Array.from(ri.array) : [...Array(rp.count).keys()];
      for (const v of idx) {
        pos.push(rp.getX(v), rp.getY(v), zt);
        hs.push(top);
      }
      roof.dispose();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aHeight", new THREE.Float32BufferAttribute(hs, 1));
    g.setAttribute("aUv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2).fill(0.5), 2));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, buildingMat);
    mesh.material.side = THREE.DoubleSide;
    scene.add(mesh);
    scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(edgesPts), inkLine));
  }

  // ---- Algés: the festival plan, held over the ground it describes ----
  // On the ground, OpenStreetMap's outline of the Passeio Marítimo. Above it, the
  // case study's plan as a sheet: stylised, so it floats instead of pretending to
  // be surveyed. Its long side follows the promenade; stems tie it to the ground.
  const paperMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.88, depthWrite: false, side: THREE.DoubleSide });
  const barMat = nodeMat(true);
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
    points(true, barMat);
    points(false, ghostMat);
    scene.add(sheet);
    // stems from the sheet's corners down to the ground
    sheet.updateMatrixWorld();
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

  // ---- names: a few mono labels in the page's own type, pinned to the ground ----
  // Positions: the city hall and FEUP from OpenStreetMap; the venue from its
  // polygon; Luxembourg at the station's own centre.
  type Label = { el: HTMLSpanElement; dot: HTMLSpanElement; at: THREE.Vector3; station: Station["id"][] };
  const labels: Label[] = [];
  const addLabel = (text: string, lon: number, lat: number, rel: keyof typeof reliefStyle, only: Station["id"][], lift = 0.05) => {
    if (opts.solo) return; // the phone band is too small for names; its readout says Porto
    const el = document.createElement("span");
    el.className = "mono-label pointer-events-none absolute left-0 top-0 whitespace-nowrap bg-bg/85 px-1.5 py-0.5 text-text";
    el.textContent = text;
    el.style.opacity = "0";
    el.style.transition = "opacity 0.45s var(--ease-press)";
    host.appendChild(el);
    // the point the name belongs to: a small ink dot on the ground
    const dot = document.createElement("span");
    dot.className = "pointer-events-none absolute left-0 top-0 size-1.5 rounded-full bg-text";
    dot.style.opacity = "0";
    dot.style.transition = el.style.transition;
    host.appendChild(dot);
    const p = local(lon, lat);
    labels.push({ el, dot, at: new THREE.Vector3(p.x, p.y, groundZ(rel, lon, lat) + lift), station: only });
  };
  addLabel("Câmara Municipal do Porto", -8.6107, 41.1502, "porto", ["porto"], 0.02);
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
    const { width, height } = host.getBoundingClientRect();
    camera.updateMatrixWorld(); // project() reads the matrix render() would only refresh later
    for (const l of labels) {
      v.copy(l.at).project(camera);
      const on = l.station.includes(here) && v.z < 1 && Math.hypot(v.x, v.y) < 0.7;
      l.el.style.opacity = l.dot.style.opacity = on ? String(near) : "0";
      // right of its point in the left half, left of it in the right half, so a name never runs into the fade
      const px = ((v.x + 1) / 2) * width;
      const py = ((1 - v.y) / 2) * height;
      if (on) {
        l.el.style.transform = `translate(${v.x > 0 ? px - 8 : px + 8}px, ${py - 8}px) translate(${v.x > 0 ? "-100%" : "0"}, -100%)`;
        l.dot.style.transform = `translate(${px}px, ${py}px) translate(-50%, -50%)`;
      }
    }
  };

  // ---- colours from the tokens, re-read when the theme flips ----
  const applyTheme = () => {
    const ink = token("--text", "#191510");
    const amber = token("--accent", "#a06a10");
    for (const m of materials) {
      (m.uniforms.uInk.value as THREE.Color).copy(ink);
      m.uniforms.uLightInk.value = isNight() ? 1 : 0;
    }
    inkLine.color.copy(ink);
    faintLine.color.copy(ink);
    contextLine.color.copy(ink);
    amberLine.color.copy(amber);
    edgeLine.color.copy(ink);
    companyMat.color.copy(ink);
    candidateMat.color.copy(ink);
    paperMat.color.copy(token("--bg", "#f7f3ea"));
    barMat.color.copy(amber);
    ghostMat.color.copy(ink);
    invalidate();
  };
  const themeObserver = new MutationObserver(applyTheme);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  // ---- sun ----
  let sunNow = opts.now ?? new Date();
  let sun = sunPosition(sunNow, stations[0].lat, stations[0].lon);
  const updateSun = (st: Station) => {
    if (!opts.now) sunNow = new Date();
    sun = sunPosition(sunNow, st.lat, st.lon);
    for (const m of materials) setSun(m, sun);
  };
  const sunTimer = opts.now ? undefined : window.setInterval(() => {
    updateSun(current);
    invalidate();
  }, 60_000);

  // ---- camera ----
  const views: View[] = stations.map((s) => ({ ...local(s.lon, s.lat), w: s.w }));
  let progress = opts.progress ?? 0;
  let tween: { from: number; to: number; start: number } | null = null;
  let current = stations[0];
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  const place = () => {
    const n = stations.length;
    const p = Math.min(n - 1, Math.max(0, progress));
    const i = Math.min(n - 2, Math.floor(p));
    const tRaw = p - i;
    const t = tRaw; // the scroll is the clock; the path itself eases (van Wijk–Nuij)
    const A = stations[i];
    const B = stations[i + 1];
    const view = flight(views[i], views[i + 1]).at(t);
    current = tRaw < 0.5 ? A : B;
    const lift = Math.min(1, (2.5 * Math.max(A.w, B.w)) / view.w);
    const tilt = (A.tilt + (B.tilt - A.tilt) * t) * lift + pointer.y * 2.5;
    const bearing = A.bearing + (B.bearing - A.bearing) * t + pointer.x * 3;
    const { width, height } = renderer.domElement.getBoundingClientRect();
    const aspect = Math.max(0.3, width / Math.max(1, height));
    camera.aspect = aspect;
    const hfov = 2 * Math.atan(Math.tan((VFOV * Math.PI) / 360) * aspect);
    const dist = view.w / 2 / Math.tan(hfov / 2);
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
    opts.onReadout?.({
      lon: geo.lon,
      lat: geo.lat,
      widthKm: view.w,
      bearing: ((bearing % 360) + 360) % 360,
      sun,
      station: current,
      at: sunNow,
    });
    const wide = Math.min(1, Math.max(0, (view.w - 40) / 160));
    contextLine.opacity = 0.4 * wide;
    contextLine.visible = wide > 0;
    // the network belongs to Porto: it stands only near the Porto stations
    network.visible = view.w < 60 && (tRaw < 0.5 ? A : B).relief === "porto";
    // names only once the camera is down near a station
    const st = tRaw < 0.5 ? A : B;
    placeLabels(st.id, Math.max(0, Math.min(1, (2 * st.w - view.w) / st.w)) * (introStart >= 0 ? 0 : 1));
    // the plan belongs to Algés: it is only legible from near the ground
    sheet.visible = view.w < 12 && current.id === "alges";
    if (sheet.userData.stems) sheet.userData.stems.visible = sheet.visible;
  };

  // ---- drawing on demand ----
  let dirty = true;
  let raf = 0;
  let introStart = opts.still ? -1 : performance.now();
  let first = true;
  let introFrames = 0;
  function invalidate() {
    dirty = true;
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function frame(now: number) {
    raf = 0;
    let animating = false;
    if (introStart >= 0) {
      const k = easePress((now - introStart) / INTRO_MS);
      for (const m of materials) m.uniforms.uFade.value = k;
      const drawn = Math.max(0, Math.min(1, ((now - introStart) / INTRO_MS - 0.35) / 0.65));
      for (const l of arcs) l.geometry.setDrawRange(0, Math.ceil(41 * easePress(drawn)));
      introFrames++;
      if (k >= 1 && drawn >= 1) {
        // the intro is the only continuous run, so it doubles as the frame-rate probe
        if ((introFrames * 1000) / (now - introStart) < MIN_FPS) opts.onSlow?.();
        introStart = -1;
        dirty = true; // one more frame, now with the names
      } else animating = true;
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
    if (dirty || animating) {
      place();
      renderer.render(scene, camera);
      dirty = false;
      if (first) {
        first = false;
        opts.onFirstFrame?.();
      }
    }
    if (animating) raf = requestAnimationFrame(frame);
  }

  const resize = () => {
    const { width, height } = host.getBoundingClientRect();
    renderer.setSize(Math.max(1, width), Math.max(1, height), false);
    invalidate();
  };
  // Compile every shader before the first frame, off the main thread where the
  // driver allows (KHR_parallel_shader_compile); done inside the first render it
  // blocked a phone for over a second.
  {
    const { width, height } = host.getBoundingClientRect();
    renderer.setSize(Math.max(1, width), Math.max(1, height), false);
    place();
    await renderer.compileAsync(scene, camera);
    if (introStart >= 0) introStart = performance.now();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  applyTheme();
  updateSun(current);
  resize();

  return {
    setProgress(p: number) {
      if (opts.still) {
        progress = p;
      } else if (p !== (tween ? tween.to : progress)) {
        tween = { from: progress, to: p, start: performance.now() };
      } else return;
      invalidate();
    },
    setPointer(nx: number, ny: number) {
      if (opts.still) return;
      pointer.tx = Math.max(-1, Math.min(1, nx));
      pointer.ty = Math.max(-1, Math.min(1, ny));
      invalidate();
    },
    dispose() {
      cancelAnimationFrame(raf);
      if (sunTimer) clearInterval(sunTimer);
      ro.disconnect();
      themeObserver.disconnect();
      scene.traverse((o) => {
        const g = (o as THREE.Mesh).geometry;
        if (g) g.dispose();
      });
      for (const m of [...materials, inkLine, faintLine, contextLine, amberLine, edgeLine, companyMat, candidateMat, paperMat, barMat, ghostMat]) m.dispose();
      renderer.dispose();
      canvas.remove();
      for (const l of labels) l.el.remove(), l.dot.remove();
    },
  };
}
