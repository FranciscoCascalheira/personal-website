import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { influences, type Influence } from "./influences.ts";
import { byBirth } from "./influence-dates.ts";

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

export type Pal = { bg: string; ink: string; accent: string; paper: string; wall: string; fire: string; sky: string; stone: string; museum: string };

export type InfluencesHandle = {
  setSize(w: number, h: number): void;
  setProgress(p: number): void;
  pick(x: number, y: number): string | undefined;
  dispose(): void;
};

type Fig = { f: Influence; card: THREE.Mesh };

const ACT_TURN: [number, number] = [0.38, 0.6];
const ACT_TAPE: [number, number] = [0.7, 0.88];
const CELL = 1.12;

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
  g.font = `500 22px ${mono}`;
  g.globalAlpha = 0.7;
  g.fillText(f.dates.toUpperCase(), 26, 492);
  g.globalAlpha = 1;
  g.strokeStyle = pal.bg;
  g.lineWidth = 2;
  g.strokeRect(1, 1, W - 2, H - 2);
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
  const g = c.getContext("2d")!;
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
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(pal.bg, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(pal.bg, 18, 60);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 300);
  scene.add(new THREE.HemisphereLight(pal.sky, pal.bg, 0.6));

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
    scene.add(card);
    figs.push({ f: s.f, card });
  });

  // the cave: the wall, the fire, and each card's shadow on the wall
  const fire = new THREE.PointLight(pal.fire, 260, 40, 1.2);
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
  let size = { w: 1, h: 1 };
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

  const stage = () => {
    const p = progress;
    const turn = smooth(ACT_TURN[0], ACT_TURN[1], p);
    const tape = smooth(ACT_TAPE[0], ACT_TAPE[1], p);
    // the fire walks behind the procession, so the shadows move across the wall
    lightPos.set(-8 + p * 16, 3.5, 22);
    fire.position.copy(lightPos).setZ(-6);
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
    const now = idx === null ? null : figs[shown].f.id;
    if (now !== reading) {
      reading = now;
      onRead?.(now);
    }
  };

  let raf = 0;
  let disposed = false;
  function render() {
    if (raf || disposed) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      stage();
      renderer.render(scene, camera);
    });
  }

  const ray = new THREE.Raycaster();
  return {
    setSize(w, h) {
      size = { w, h };
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      render();
    },
    setProgress(p) {
      if (p === progress) return;
      progress = p;
      render();
    },
    pick(x, y) {
      ray.setFromCamera(new THREE.Vector2((x / size.w) * 2 - 1, -(y / size.h) * 2 + 1), camera);
      const hit = ray.intersectObjects(figs.filter((f) => f.card.visible).map((f) => f.card))[0];
      return hit?.object.userData.id;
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
      renderer.dispose();
      renderer.forceContextLoss(); // the observer can mount it again; free the context now
    },
  };
}
