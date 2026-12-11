import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { influences, type Influence } from "./influences.ts";
import { byBirth } from "./influence-dates.ts";
import { birthBits } from "./tape.ts";
import { ACT_TURN, ACT_TAPE } from "./cave-acts.ts";

/** The influences as Plato's cave and Turing's machine, driven by one number.
 *
 *  Act I, the cave (0 → 0.38): a wall, a fire behind the viewer, and the
 *  shadows of every figure passing across it in the order they were born.
 *  Act II, the fire (0.38 → 0.7): the view turns; the figures themselves, the
 *  engravings, stand in the firelight, Plato's marble among them.
 *  Act III, the machine (0.7 → 1): the figures fall into line as the cells of
 *  a tape, and a head reads them one by one.
 *
 *  Every card is a real engraving from /portraits, every position a real year.
 *  Main thread, mounted only near the section, drawn only when something moved. */

/** `day`, `dayWall` and `dayInk` are the paper register's ground, inset and ink:
 *  where the scene walks out to at the end of the track. */
export type Pal = { bg: string; ink: string; accent: string; paper: string; wall: string; fire: string; sky: string; stone: string; museum: string; day: string; dayWall: string; dayInk: string };

export type InfluencesHandle = {
  setSize(w: number, h: number): void;
  setProgress(p: number): void;
  /** The pointer in normalised device coordinates (-1…1, y up); null releases it. */
  setPointer(nx: number | null, ny?: number): void;
  /** What is under a point: a shadow (Act I, never named to the reader) or a card. */
  pick(nx: number, ny: number): { id: string; act: 1 | 2 } | null;
  /** Act II: the card at this index (birth order) comes close, for the keyboard. */
  focus(index: number | null): void;
  /** The walk out (0 night … 1 daylight): the ground and wall turn to paper, the fire goes out. */
  setDaylight(k: number): void;
  dispose(): void;
};

type Fig = { f: Influence; card: THREE.Mesh };

const CELL = 1.12;
const FIRE = 260; // the fire's full intensity, before the walk out
const RIM = new THREE.Vector3(6.4, 3.4, 16.5); // behind Plato's bust, on the cards' side

// the house curve, --ease-press (read from the CSS at mount), solved for x
let PRESS = [0.22, 1, 0.36, 1];
function easePress(x: number): number {
  const [x1, y1, x2, y2] = PRESS;
  const bez = (t: number, a: number, b: number) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  let lo = 0, hi = 1, t = x;
  for (let i = 0; i < 24; i++) {
    t = (lo + hi) / 2;
    if (bez(t, x1, x2) < x) lo = t;
    else hi = t;
  }
  return bez(t, y1, y2);
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Which figure the tape head is on at progress p (null before the tape). */
export function readingAt(p: number, n: number): number | null {
  if (p < ACT_TAPE[1]) return null;
  return Math.min(n - 1, Math.max(0, Math.floor(smooth(ACT_TAPE[1], 1, p) * n)));
}

/** The figures in the order they were born. */
export const inOrder = () =>
  byBirth(influences).map((f) => ({ f }));

function cardTexture(f: Influence, img: HTMLImageElement | null, pal: Pal, serif: string, mono: string, k = 1) {
  const W = 512;
  const H = 560;
  const c = document.createElement("canvas");
  c.width = W * k;
  c.height = H * k;
  const g = c.getContext("2d")!;
  g.scale(k, k);
  g.fillStyle = pal.paper;
  g.fillRect(0, 0, W, H);
  if (img) {
    g.globalCompositeOperation = "multiply";
    g.drawImage(img, 16, 16, W - 32, ((W - 32) * 3) / 4);
    g.globalCompositeOperation = "source-over";
  }
  g.fillStyle = pal.bg;
  g.font = `54px ${serif}`;
  g.fillText(f.name.length > 18 ? f.name.split(" ").slice(-1)[0] : f.name, 24, 446);
  // in act III a card shows ~210 px wide on a 1440x900 screen (0.41 of the texture):
  // 32 px here reads at ~13 px there; the old 22 px came out near 9
  g.font = `500 32px ${mono}`;
  // 0.85 keeps the dates a step quieter than the name; 502 sits them under it with the old gap
  g.globalAlpha = 0.85;
  g.fillText(f.dates.toUpperCase(), 26, 502);
  g.globalAlpha = 1;
  g.strokeStyle = pal.bg;
  g.lineWidth = 2;
  g.strokeRect(1, 1, W - 2, H - 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** What the head writes under a cell: the birth year in binary, in the given ink. */
function symbolTexture(f: Influence, ink: string, mono: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 96;
  const g = c.getContext("2d")!;
  g.fillStyle = ink;
  g.font = `500 52px ${mono}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(birthBits(f.dates), 256, 50, 500);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** The ink of an engraving as a shadow: dark lines opaque, paper clear, softened. */
function shadowTexture(img: HTMLImageElement) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 192;
  const g = c.getContext("2d", { willReadFrequently: true })!; // read back by pick()
  g.filter = "blur(2px)";
  g.drawImage(img, 0, 0, 256, 192);
  const d = g.getImageData(0, 0, 256, 192);
  for (let i = 0; i < d.data.length; i += 4) {
    const lum = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3;
    // the paper (about 236) clears completely; only the ink casts
    d.data[i + 3] = Math.min(255, Math.max(0, 210 - lum) * 2.4);
    d.data[i] = d.data[i + 1] = d.data[i + 2] = 0;
  }
  g.putImageData(d, 0, 0);
  return new THREE.CanvasTexture(c);
}

export async function createInfluences(
  canvas: HTMLCanvasElement,
  pal: Pal,
  fonts: { serif: string; mono: string },
  onRead?: (id: string | null) => void,
): Promise<InfluencesHandle> {
  const press = getComputedStyle(document.documentElement).getPropertyValue("--ease-press").match(/cubic-bezier\(([^)]+)\)/);
  if (press) PRESS = press[1].split(",").map(Number);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(pal.bg, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(pal.bg, 18, 60);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 300);
  const ambient = new THREE.HemisphereLight(pal.sky, pal.bg, 0.6);
  scene.add(ambient);

  const loadImg = (id: string) =>
    new Promise<HTMLImageElement | null>((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = `/portraits/web/${id}.webp`;
    });
  const sorted = inOrder();
  const imgs = await Promise.all(sorted.map((s) => loadImg(s.f.id)));
  const n = sorted.length;

  const figs: Fig[] = [];
  let sharp = false; // the 800 px engravings are fetched once, when the tape is in view
  const cardGeo = new THREE.PlaneGeometry(2.2, 2.4);
  sorted.forEach((s, i) => {
    const mat = new THREE.MeshBasicMaterial({ map: cardTexture(s.f, imgs[i], pal, fonts.serif, fonts.mono), fog: true });
    const card = new THREE.Mesh(cardGeo, mat);
    card.userData.id = s.f.id;
    card.userData.i = i;
    scene.add(card);
    figs.push({ f: s.f, card });
  });

  // the cave: the wall, the fire, and each card's shadow on the wall
  const fire = new THREE.PointLight(pal.fire, FIRE, 40, 1.2);
  scene.add(fire);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 30), new THREE.MeshLambertMaterial({ color: pal.wall }));
  wall.position.set(0, 6, -14);
  scene.add(wall);
  const shGeo = new THREE.PlaneGeometry(2.2, 1.65);
  const shadows: { m: THREE.Mesh; fig: Fig }[] = [];
  figs.forEach((fig, i) => {
    const im = imgs[i];
    if (!im) return;
    const m = new THREE.Mesh(shGeo, new THREE.MeshBasicMaterial({ map: shadowTexture(im), transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
    m.userData.i = i;
    scene.add(m);
    shadows.push({ m, fig });
  });

  // Turing's tape: one cell per figure, behind the cards that become its symbols
  const cells = new THREE.Group();
  const cellGeo = new THREE.BoxGeometry(1.0, 1.0, 0.08);
  const cellMat = new THREE.MeshBasicMaterial({ color: pal.wall });
  for (let i = 0; i < n; i++) {
    const cell = new THREE.Mesh(cellGeo, cellMat);
    cell.position.set((n / 2 - i) * CELL, 0, 0); // screen right is -x once turned
    cells.add(cell);
  }
  // under each cell, the symbol the head writes as it passes; hidden until then
  // each symbol is painted twice, in the night's ink and the day's, and the exit swaps them
  const symGeo = new THREE.PlaneGeometry(1.05, 0.2);
  const symInk = sorted.map((s) => [symbolTexture(s.f, pal.ink, fonts.mono), symbolTexture(s.f, pal.dayInk, fonts.mono)]);
  const syms = sorted.map((s, i) => {
    const m = new THREE.Mesh(symGeo, new THREE.MeshBasicMaterial({ map: symInk[i][0], transparent: true, opacity: 0, depthWrite: false, fog: false }));
    m.position.set((n / 2 - i) * CELL, -0.8, -0.38); // just in front of the cards' plane
    m.rotation.y = Math.PI; // read from the turned camera
    m.visible = false;
    cells.add(m);
    return m;
  });
  cells.position.set(0, -2.2, 6.5);
  scene.add(cells);
  const head = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.2, 1.25, 0.12)), new THREE.LineBasicMaterial({ color: pal.accent }));
  scene.add(head);

  // Plato's marble, plain lit stone, by the fire he wrote about
  const stone = new THREE.MeshStandardMaterial({ color: pal.stone, roughness: 0.8, metalness: 0 });
  // a cool museum light on the marble once the view has turned; cards are
  // unlit (MeshBasic), so it touches only the stone and the cave wall
  const museum = new THREE.DirectionalLight(pal.museum, 0);
  museum.position.set(-6, 9, -10);
  scene.add(museum);
  const bust = new THREE.Group();
  new GLTFLoader()
    .loadAsync("/busts/plato-r1.glb")
    .then((gltf) => {
      const obj = gltf.scene;
      if (disposed) return void obj.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      obj.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = stone;
      });
      const plato = influences.find((f) => f.id === "plato")?.bust;
      if (plato) obj.rotation.set(...plato.rotation);
      const box = new THREE.Box3().setFromObject(obj);
      const size = box.getSize(new THREE.Vector3());
      obj.scale.setScalar(3.2 / Math.max(size.x, size.y, size.z));
      box.setFromObject(obj);
      obj.position.sub(box.getCenter(new THREE.Vector3()));
      bust.add(obj);
      render();
    })
    .catch(() => {}); // the cards stand without it
  // beside the wall of figures, on the reader's left once the view has turned
  bust.position.set(8.2, 1.6, 13);
  bust.rotation.y = Math.PI;
  scene.add(bust);
  museum.target = bust;

  // ---- staging by progress ----
  let progress = 0;
  let daylight = 0;
  const night = { bg: new THREE.Color(pal.bg), wall: new THREE.Color(pal.wall) };
  const day = { bg: new THREE.Color(pal.day), wall: new THREE.Color(pal.dayWall) };
  const ground = new THREE.Color();
  let reading: string | null = null;
  const lightPos = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const back = new THREE.Vector3(0, 3, 18);
  const fireSide = new THREE.Vector3(0, 2.2, -8);
  const wallLook = new THREE.Vector3(0, 4, -14);
  // Act II: every figure on one wall in the firelight, nine to a row, in the
  // order they were born, read left to right from the turned camera (x falls)
  const COLS = 9;
  const formation = (i: number) => {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const c = col - (COLS - 1) / 2;
    return new THREE.Vector3(-c * 1.85 - 1.2, 5.6 - row * 2.05, 13 + Math.abs(c) * 0.22);
  };
  const homes = figs.map((_, i) => formation(i));

  // the reader's hand: in Act I the pointer is the fire; in Act II the card
  // under it (or the chip focused from the keyboard) comes close
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let pointer: { x: number; y: number } | null = null;
  let hover: number | null = null;
  let focused: number | null = null;
  let chase = false; // the fire is easing toward the pointer, or back to its path
  const want = new THREE.Vector3();
  const mag = figs.map(() => 0); // 0…1 along the 200 ms approach, per card
  const ink = syms.map(() => 0); // 0…1 along the 250 ms writing, per symbol
  const toward = (v: number, goal: number, step: number) => (still ? goal : v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step));

  /** Stages the frame; true while something is still easing (keep drawing). */
  const stage = (dt: number) => {
    let moving = false;
    const p = progress;
    const turn = smooth(ACT_TURN[0], ACT_TURN[1], p);
    const tape = smooth(ACT_TAPE[0], ACT_TAPE[1], p);
    // the fire walks behind the procession, so the shadows move across the wall;
    // in the cave, the reader's pointer carries it instead
    const follow = !!pointer && p < ACT_TURN[0] && !still;
    if (follow) want.set(pointer!.x * 6, 3.5 + pointer!.y * 2, 22 + pointer!.y * 4);
    else want.set(-8 + p * 16, 3.5, 22);
    if (follow) chase = true;
    if (chase) {
      lightPos.lerp(want, 0.15);
      if (lightPos.distanceTo(want) < 0.02) {
        lightPos.copy(want);
        if (!follow) chase = false;
      } else moving = true;
    } else lightPos.copy(want);
    fire.position.copy(lightPos).setZ(-6);
    // once the view has turned the fire lights only the marble (the cards are
    // unlit, the wall is behind the camera): it moves behind the bust and dims,
    // a warm rim on stone the museum light shows in its own grey
    fire.position.lerp(RIM, turn);
    const pass = (Math.min(p, 0.5) / 0.5 - 0.5) * n * 1.9;
    figs.forEach((fig, i) => {
      const proc = tmp.set((i - n / 2) * 1.9 - pass, 2 + Math.sin(i * 1.7) * 0.7, 6 + (i % 3) * 1.2);
      fig.card.position.copy(proc).lerp(homes[i], turn).lerp(new THREE.Vector3((n / 2 - i) * CELL, -2.2, 6.1), tape);
      fig.card.scale.setScalar((1 - turn * 0.3) * (1 - tape * 0.4));
      fig.card.rotation.set(0, turn * Math.PI, 0);
      // the prisoners never see the figures, only their shadows
      fig.card.visible = turn > 0.02;
    });
    for (const s of shadows) {
      // the card's centre projected from the light onto the wall (z = -14)
      const c = s.fig.card.position;
      const k = (lightPos.z + 14) / (lightPos.z - c.z);
      tmp.copy(c).sub(lightPos).multiplyScalar(k).add(lightPos);
      s.m.position.set(tmp.x, tmp.y + 2, -13.95);
      s.m.scale.setScalar(k * (1 - tape * 0.5));
      (s.m.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - tape);
      s.m.visible = tape < 0.99;
    }
    const idx = readingAt(p, n);
    const hi = idx ?? Math.min(n - 1, Math.max(0, Math.floor(smooth(0.82, 1, p) * n)));
    // the frame glides cell to cell and rests centred on the cell it reads
    const c = idx === null ? hi : Math.min(n - 1, smooth(ACT_TAPE[1], 1, p) * n);
    const slide = Math.floor(c) + smooth(0.6, 1, c - Math.floor(c));
    head.position.set((n / 2 - Math.min(n - 1, slide)) * CELL, -2.2, 6.15);
    const shown = Math.min(n - 1, Math.round(slide)); // the label follows the frame
    head.visible = tape > 0.6;
    if (tape > 0.6 && !sharp) {
      sharp = true;
      sorted.forEach((s, i) => {
        const im = new Image();
        im.onload = () => {
          if (disposed) return;
          const mat = figs[i].card.material as THREE.MeshBasicMaterial;
          mat.map?.dispose();
          mat.map = cardTexture(s.f, im, pal, fonts.serif, fonts.mono, 1.5);
          mat.needsUpdate = true;
          render();
        };
        im.src = `/portraits/web800/${s.f.id}.webp`;
      });
    }
    bust.visible = turn > 0.3 && tape < 0.5;
    museum.intensity = 2.6 * turn * (1 - tape);
    cells.visible = tape > 0.9;
    // camera: facing the wall, turned to the fire, then along the tape with its head
    // the view swings round on the spot (yaw), so mid-turn it sweeps across the procession
    camera.position.copy(back).lerp(fireSide, turn);
    const yaw = turn * Math.PI;
    const look = camera.position.clone().add(tmp.set(-Math.sin(yaw) * 20, (wallLook.y - back.y) * (1 - turn), -Math.cos(yaw) * 20));
    if (tape > 0) {
      // ease in late, so the line forms in view before the camera closes on the head
      const k = tape * tape;
      camera.position.lerp(new THREE.Vector3(head.position.x, -1.2, 0.5), k);
      look.lerp(new THREE.Vector3(head.position.x, -2.2, 6.1), k);
    }
    camera.lookAt(look);
    // Act II: one card at a time comes 0.6 closer and 1.6x larger
    const near = turn > 0.5 && tape < 0.02 ? (hover ?? focused) : null;
    figs.forEach((fig, i) => {
      const was = mag[i];
      mag[i] = toward(was, i === near ? 1 : 0, dt / 200);
      if (mag[i] !== (i === near ? 1 : 0)) moving = true;
      const e = easePress(mag[i]);
      if (e === 0) return;
      fig.card.scale.multiplyScalar(1 + 0.6 * e);
      fig.card.position.add(tmp.copy(camera.position).sub(fig.card.position).setLength(0.6 * e));
    });
    // Act III: the head writes each symbol as it reaches the cell, and the tape
    // forgets the cells it has not reached when the reader scrolls back
    const upTo = still ? n - 1 : idx === null ? -1 : shown;
    syms.forEach((m, i) => {
      const goal = i <= upTo ? 1 : 0;
      ink[i] = toward(ink[i], goal, dt / 250);
      if (ink[i] !== goal) moving = true;
      (m.material as THREE.MeshBasicMaterial).opacity = ink[i];
      m.visible = ink[i] > 0;
    });
    // the exit: the ground, the fog and the wall take the paper, the fire goes out,
    // the daylight fills the room, and the head's symbols darken into ink
    ground.copy(night.bg).lerp(day.bg, daylight);
    renderer.setClearColor(ground, 1);
    (scene.fog as THREE.Fog).color.copy(ground);
    (wall.material as THREE.MeshLambertMaterial).color.copy(night.wall).lerp(day.wall, daylight);
    fire.intensity = FIRE * (1 - daylight) * (1 - 0.97 * turn);
    ambient.intensity = 0.6 + 1.8 * daylight;
    // the symbols switch to ink once the ground is light enough to carry it: a
    // blend would sit grey on grey through the middle of the walk
    syms.forEach((m, i) => ((m.material as THREE.MeshBasicMaterial).map = symInk[i][daylight > 0.4 ? 1 : 0]));
    const now = idx === null ? null : figs[shown].f.id;
    if (now !== reading) {
      reading = now;
      onRead?.(now);
    }
    return moving;
  };

  let raf = 0;
  let last = 0; // time of the previous frame while easing, 0 when at rest
  let disposed = false;
  function render() {
    if (raf || disposed) return;
    raf = requestAnimationFrame((t) => {
      raf = 0;
      const moving = stage(last ? Math.min(64, t - last) : 16);
      renderer.render(scene, camera);
      // a short run only until everything has settled, then idle again
      last = moving ? t : 0;
      if (moving) render();
    });
  }

  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let lastHit: { x: number; y: number; hit: { i: number; act: 1 | 2 } | null } | null = null;
  const hitAt = (nx: number, ny: number): { i: number; act: 1 | 2 } | null => {
    ray.setFromCamera(ndc.set(nx, ny), camera);
    const card = ray.intersectObjects(figs.filter((f) => f.card.visible).map((f) => f.card))[0];
    if (card) return { i: card.object.userData.i, act: 2 };
    for (const h of ray.intersectObjects(shadows.filter((s) => s.m.visible).map((s) => s.m))) {
      // only the ink casts: a hit on the clear paper of the quad is no shadow
      const img = ((h.object as THREE.Mesh).material as THREE.MeshBasicMaterial).map!.image as HTMLCanvasElement;
      const a = img.getContext("2d")!.getImageData(Math.floor(h.uv!.x * 255), Math.floor((1 - h.uv!.y) * 191), 1, 1).data[3];
      if (a > 40) return { i: h.object.userData.i, act: 1 };
    }
    return null;
  };
  return {
    setSize(w, h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      render();
    },
    setProgress(p) {
      if (p === progress) return;
      progress = p;
      lastHit = null; // the scene moves under a still pointer
      render();
    },
    setPointer(nx, ny = 0) {
      pointer = nx === null ? null : { x: nx, y: ny };
      const hit = pointer ? hitAt(pointer.x, pointer.y) : null;
      lastHit = pointer && { x: pointer.x, y: pointer.y, hit }; // pick() at the same point reuses it
      const h = hit?.act === 2 ? hit.i : null;
      if (h === hover && !(pointer && progress < ACT_TURN[0]) && !chase) return;
      if (h !== null && h !== hover) focused = null; // the latest hand wins
      hover = h;
      render();
    },
    pick(nx, ny) {
      const hit = lastHit && lastHit.x === nx && lastHit.y === ny ? lastHit.hit : hitAt(nx, ny);
      return hit && { id: figs[hit.i].f.id, act: hit.act };
    },
    setDaylight(k) {
      if (k === daylight) return;
      daylight = k;
      render();
    },
    focus(index) {
      if (index === focused) return;
      focused = index;
      if (index !== null) hover = null;
      render();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | undefined;
        if (mat && "map" in mat) (mat as THREE.MeshBasicMaterial).map?.dispose();
        mat?.dispose?.();
      });
      for (const t of symInk.flat()) t.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // the observer can mount it again; free the context now
    },
  };
}
