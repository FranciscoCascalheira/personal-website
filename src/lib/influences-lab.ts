import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { influences, type Influence } from "./influences";
import { lifespan } from "./influence-dates";

/** The influences as a three.js scene, two stagings of the same data for the
 *  laboratory. Every card is a real engraving from /portraits, every thread a
 *  documented link from influences.ts, and every position a real year.
 *
 *  "time":  a gallery walked through time. Cards stand along the corridor at
 *           their birth year (compressed toward the past, x = √age), threads
 *           arc between linked figures, the marble busts stand on plinths.
 *  "cave":  Plato's wall first: only the cards' shadows, cast by a light the
 *           scroll moves. Then the view turns to the light and the figures,
 *           and at the end they line up as the cells of Turing's tape, read in
 *           order by a moving head. */

export type Mode = "time" | "cave";
export type Pal = { bg: string; ink: string; accent: string; paper: string; wall: string; fog: string };

const START = -900;
const END = 2030;
const DEPTH = 160; // corridor length, scene units
/** 0 at the far past, 1 now; compressed toward the past (x = 1 − √age) */
const along = (y: number) => 1 - Math.sqrt((END - y) / (END - START));

type Fig = { f: Influence; from: number; card: THREE.Mesh; home: THREE.Vector3; side: number };

function cardTexture(f: Influence, img: HTMLImageElement | null, pal: Pal, serif: string, mono: string) {
  const W = 512;
  const H = 560;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = pal.paper;
  g.fillRect(0, 0, W, H);
  if (img) {
    g.globalCompositeOperation = "multiply";
    g.drawImage(img, 16, 16, W - 32, ((W - 32) * 3) / 4);
    g.globalCompositeOperation = "source-over";
  }
  g.fillStyle = "#16110a";
  g.font = `54px ${serif}`;
  g.fillText(f.name.length > 18 ? f.name.split(" ").slice(-1)[0] : f.name, 24, 446);
  g.font = `500 22px ${mono}`;
  g.fillStyle = "#5f5440";
  g.fillText(f.dates.toUpperCase(), 26, 492);
  g.strokeStyle = "rgba(22,17,10,0.5)";
  g.lineWidth = 2;
  g.strokeRect(1, 1, W - 2, H - 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** the ink of an engraving as alpha: dark lines opaque, paper clear */
function shadowTexture(img: HTMLImageElement) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 192;
  const g = c.getContext("2d")!;
  g.filter = "blur(2px)";
  g.drawImage(img, 0, 0, 256, 192);
  const d = g.getImageData(0, 0, 256, 192);
  for (let i = 0; i < d.data.length; i += 4) {
    const lum = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3;
    // ink is dark and opaque; paper is light or transparent
    d.data[i + 3] = Math.min(255, ((255 - lum) * d.data[i + 3]) / 255 * 1.6);
    d.data[i] = d.data[i + 1] = d.data[i + 2] = 0;
  }
  g.putImageData(d, 0, 0);
  return new THREE.CanvasTexture(c);
}

export async function createInfluences(
  canvas: HTMLCanvasElement,
  mode: Mode,
  pal: Pal,
  fonts: { serif: string; mono: string },
) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(pal.bg, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(pal.fog, 18, mode === "time" ? 46 : 60);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 300);
  scene.add(new THREE.HemisphereLight("#fff4de", pal.bg, 1.1));
  const key = new THREE.DirectionalLight("#ffffff", 1.4);
  key.position.set(-4, 10, 6);
  scene.add(key);

  const loadImg = (id: string) =>
    new Promise<HTMLImageElement | null>((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = `/portraits/${id}-l1.png`;
    });
  const sorted = [...influences].map((f) => ({ f, from: lifespan(f.dates).from })).sort((a, b) => a.from - b.from);
  const imgs = await Promise.all(sorted.map((s) => loadImg(s.f.id)));

  const figs: Fig[] = [];
  const cardGeo = new THREE.PlaneGeometry(2.2, 2.4);
  sorted.forEach((s, i) => {
    const mat = new THREE.MeshBasicMaterial({ map: cardTexture(s.f, imgs[i], pal, fonts.serif, fonts.mono), fog: true });
    const card = new THREE.Mesh(cardGeo, mat);
    card.userData.id = s.f.id;
    const side = i % 2 === 0 ? -1 : 1;
    const z = -along(s.from) * DEPTH;
    // crowded centuries spread across the corridor instead of stacking
    const lane = (i % 4) - 1.5;
    const home = new THREE.Vector3(side * (3.2 + Math.abs(lane) * 0.9), 1.6 + (lane > 0 ? 0.7 : -0.1), z);
    card.position.copy(home);
    card.rotation.y = -side * 0.35;
    scene.add(card);
    figs.push({ f: s.f, from: s.from, card, home, side });
  });
  const byId = Object.fromEntries(figs.map((x) => [x.f.id, x]));

  // threads: the documented links, once per pair; the strong one in the accent
  const threads = new THREE.Group();
  const seen = new Set<string>();
  for (const x of figs) {
    for (const l of x.f.links) {
      const y = byId[l.to];
      const k = [x.f.id, l.to].sort().join("|");
      if (!y || seen.has(k)) continue;
      seen.add(k);
      const a = x.home.clone().add(new THREE.Vector3(0, 1.3, 0));
      const b = y.home.clone().add(new THREE.Vector3(0, 1.3, 0));
      const mid = a.clone().lerp(b, 0.5);
      mid.y += 1.5 + a.distanceTo(b) * 0.12;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const geo = new THREE.TubeGeometry(curve, 64, l.strong ? 0.035 : 0.012, 5, false);
      const m = new THREE.MeshBasicMaterial({ color: l.strong ? pal.accent : pal.ink, transparent: true, opacity: l.strong ? 1 : 0.45, fog: true });
      threads.add(new THREE.Mesh(geo, m));
    }
  }
  scene.add(threads);

  // the floor: a ruled timeline, one line per century, labels at the turns that matter
  const floor = new THREE.Group();
  const ruleMat = new THREE.LineBasicMaterial({ color: pal.ink, transparent: true, opacity: 0.25, fog: true });
  const rules: number[] = [];
  for (let y = -800; y <= 2000; y += 100) {
    const z = -along(y) * DEPTH;
    rules.push(-7, 0, z, 7, 0, z);
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute("position", new THREE.Float32BufferAttribute(rules, 3));
  floor.add(new THREE.LineSegments(rg, ruleMat));
  for (const y of [-800, -400, 1, 1000, 1500, 1800, 1900, 2000]) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 64;
    const g = c.getContext("2d")!;
    g.fillStyle = pal.ink;
    g.font = `500 30px ${fonts.mono}`;
    g.fillText(y < 0 ? `${-y} BC` : y === 1 ? "AD 1" : String(y), 8, 44);
    const t = new THREE.CanvasTexture(c);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.5), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: true }));
    lab.rotation.x = -Math.PI / 2;
    lab.position.set(-1, 0.01, -along(y) * DEPTH + 0.6);
    floor.add(lab);
  }
  scene.add(floor);

  // the scanned marble, plain lit stone (no engraving shader: that was the tangle)
  const stone = new THREE.MeshStandardMaterial({ color: "#e9e2d2", roughness: 0.75, metalness: 0 });
  const loader = new GLTFLoader();
  const busts = new Map<string, THREE.Object3D>();
  await Promise.all(
    ["plato", "socrates"].map(async (id) => {
      const f = byId[id];
      if (!f?.f.bust) return;
      try {
        const gltf = await loader.loadAsync(`/busts/${f.f.bust.file}`);
        const obj = gltf.scene;
        obj.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = stone;
        });
        const box = new THREE.Box3().setFromObject(obj);
        const size = box.getSize(new THREE.Vector3());
        const k = 1.5 / Math.max(size.x, size.y, size.z);
        obj.scale.setScalar(k);
        box.setFromObject(obj);
        const centre = box.getCenter(new THREE.Vector3());
        obj.position.sub(centre);
        const holder = new THREE.Group();
        holder.add(obj);
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.9), new THREE.MeshStandardMaterial({ color: pal.paper, roughness: 0.9 }));
        plinth.position.y = -1.3;
        holder.add(plinth);
        holder.position.copy(f.home).add(new THREE.Vector3(-f.side * 1.9, 0.2, 0.6));
        holder.rotation.y = -f.side * 0.5;
        scene.add(holder);
        busts.set(id, holder);
      } catch {
        // a missing scan leaves the card standing alone
      }
    }),
  );

  // ---- the cave: a wall, a light, and each card's shadow on it ----
  const fire = new THREE.PointLight("#ffb35c", 0, 40, 1.2);
  if (mode === "cave") fire.intensity = 260;
  const cave = new THREE.Group();
  const shadows: { m: THREE.Mesh; fig: Fig }[] = [];
  let tapeHead: THREE.Mesh | undefined;
  if (mode === "cave") {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 30, 80, 30), new THREE.MeshLambertMaterial({ color: pal.wall }));
    cave.add(fire);
    wall.position.set(0, 6, -14);
    cave.add(wall);
    const shGeo = new THREE.PlaneGeometry(2.2, 1.65);
    figs.forEach((fig, i) => {
      const im = imgs[i];
      if (!im) return;
      const m = new THREE.Mesh(shGeo, new THREE.MeshBasicMaterial({ map: shadowTexture(im), transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
      cave.add(m);
      shadows.push({ m, fig });
    });
    // Turing's tape: one cell per figure, the head moves along it
    const cells = new THREE.Group();
    const cellGeo = new THREE.BoxGeometry(1.0, 1.0, 0.08);
    const cellMat = new THREE.MeshBasicMaterial({ color: pal.paper });
    figs.forEach((_, i) => {
      const cell = new THREE.Mesh(cellGeo, cellMat);
      cell.position.set((i - figs.length / 2) * 1.12, 0, 0);
      cells.add(cell);
    });
    cells.position.set(0, -2.2, 6.35); // behind the cards, which become its symbols
    cells.name = "tape";
    cave.add(cells);
    tapeHead = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.2, 1.25, 0.12)), new THREE.LineBasicMaterial({ color: pal.accent })) as unknown as THREE.Mesh;
    cave.add(tapeHead);
    scene.add(cave);
    threads.visible = false;
    floor.visible = false;
  }

  // ---- staging by progress ----
  let progress = 0;
  let size = { w: 1, h: 1 };
  const lightPos = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const smooth = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  const stage = () => {
    const p = progress;
    if (mode === "time") {
      // walk from the far past to now
      const f = p * (figs.length - 1);
      const i = Math.floor(f);
      const a = figs[i].home.z;
      const b = figs[Math.min(figs.length - 1, i + 1)].home.z;
      const z = a + (b - a) * (f - i) + 7;
      camera.position.set(Math.sin(p * Math.PI * 3) * 0.6, 2.6, z);
      camera.lookAt(0, 2.0, z - 10);
      return;
    }
    // the cave: three acts
    const turn = smooth(0.38, 0.6, p); // facing the wall → facing the light
    const tape = smooth(0.7, 0.9, p); // the figures become the tape
    // the light (the fire) walks behind the cards, so the shadows move across the wall
    lightPos.set(-8 + p * 16, 3.5, 22);
    fire.position.copy(lightPos).setZ(-6);
    const n = figs.length;
    figs.forEach((fig, i) => {
      // the procession: cards on a line between the fire and the wall, in time order
      const pass = (Math.min(p, 0.5) / 0.5 - 0.5) * n * 1.9;
      const proc = new THREE.Vector3((i - n / 2) * 1.9 - pass, 2 + Math.sin(i * 1.7) * 0.7, 6 + (i % 3) * 1.2);
      const cell = new THREE.Vector3((i - n / 2) * 1.12, -2.2, 6.1);
      fig.card.position.copy(proc).lerp(cell, tape);
      fig.card.scale.setScalar(1 - tape * 0.58);
      fig.card.rotation.set(0, turn * Math.PI, 0);
      // the prisoners never see the figures, only their shadows
      fig.card.visible = turn > 0.02;
    });
    for (const s of shadows) {
      // project the card's centre from the light onto the wall plane (z = -14)
      const c = s.fig.card.position;
      const k = (lightPos.z + 14) / (lightPos.z - c.z);
      tmp.copy(c).sub(lightPos).multiplyScalar(k).add(lightPos);
      s.m.position.set(tmp.x, tmp.y + 2, -13.95);
      s.m.scale.setScalar(k * (1 - tape * 0.5));
      (s.m.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - tape);
    }
    if (tapeHead) {
      const idx = Math.min(n - 1, Math.max(0, Math.floor(smooth(0.82, 1, p) * n)));
      tapeHead.position.set((idx - n / 2) * 1.12, -2.2, 6.15);
      tapeHead.visible = tape > 0.6;
    }
    for (const b of busts.values()) b.visible = false;
    // camera: inside the cave facing the wall, turned to face the fire, then along the tape with its head
    const back = new THREE.Vector3(0, 3, 18);
    camera.position.copy(back).lerp(new THREE.Vector3(0, 1.5, -4), turn);
    const look = new THREE.Vector3(0, 4, -14).lerp(new THREE.Vector3(0, 0.5, 20), turn);
    if (tapeHead && tape > 0) {
      const hx = tapeHead.position.x;
      camera.position.lerp(new THREE.Vector3(hx, -1.2, 0.5), tape);
      look.lerp(new THREE.Vector3(hx, -2.2, 6.1), tape);
    }
    camera.lookAt(look);
  };

  const render = () => {
    stage();
    renderer.render(scene, camera);
  };
  const setSize = (w: number, h: number) => {
    size = { w, h };
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    render();
  };

  const ray = new THREE.Raycaster();
  return {
    setSize,
    setProgress(p: number) {
      progress = p;
      render();
    },
    pick(x: number, y: number): string | undefined {
      ray.setFromCamera(new THREE.Vector2((x / size.w) * 2 - 1, -(y / size.h) * 2 + 1), camera);
      const hit = ray.intersectObjects(figs.map((f) => f.card))[0];
      return hit?.object.userData.id;
    },
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | undefined;
        if (mat && "map" in mat) (mat as THREE.MeshBasicMaterial).map?.dispose();
        mat?.dispose?.();
      });
      renderer.dispose();
    },
  };
}
