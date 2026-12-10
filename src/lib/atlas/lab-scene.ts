import * as THREE from "three";
import { parseRelief, reliefGeometry, heightAt } from "./terrain.ts";
import { parseLayers, buildLayers, type LayerColors } from "./layers.ts";
import { reliefStyle, local, ORIGIN } from "./stations.ts";
import { scaleAt, unproject } from "./project.ts";
import { sunPosition } from "./sun.ts";
import { sunVector } from "./engrave.ts";

/** A still of one station with its layers, for the design laboratory: the
 *  relief shaded by the real sun, water, buildings casting real shadows, the
 *  city hall in the accent. Main thread, one frame per resize. */

export type LabPalette = LayerColors & {
  low: string;
  high: string;
  ambient: string;
  ambientK: number;
  sunK: number;
  bg?: string;
};

export type LabView = {
  relief: "porto" | "alges" | "luxembourg";
  layers?: string;
  lon: number;
  lat: number;
  w: number;
  tilt: number;
  bearing: number;
};

export async function createLabAtlas(canvas: HTMLCanvasElement, view: LabView, pal: LabPalette, sunAt: Date) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: !pal.bg, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (pal.bg) renderer.setClearColor(pal.bg, 1);
  else renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 1000);

  const [rb, lb] = await Promise.all([
    fetch(`/atlas/${view.relief}.bin`).then((r) => r.arrayBuffer()),
    view.layers ? fetch(`/atlas/${view.layers}-layers.bin`).then((r) => r.arrayBuffer()) : Promise.resolve(undefined),
  ]);
  const relief = parseRelief(rb);
  const style = reliefStyle[view.relief];
  const b = relief.bbox;
  const zScale = (scaleAt((b.south + b.north) / 2) / 1000) * style.exaggeration;
  const groundZ = (lon: number, lat: number) => heightAt(relief, lon, lat) * zScale;

  // the ground: hypsometric tint between two paper tones, lit by the sun
  const g = reliefGeometry(relief, style.exaggeration, ORIGIN);
  const hs = g.getAttribute("aHeight");
  const lo = new THREE.Color(pal.low);
  const hi = new THREE.Color(pal.high);
  const col = new Float32Array(hs.count * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < hs.count; i++) {
    tmp.copy(lo).lerp(hi, Math.min(1, hs.getX(i) / Math.max(1, relief.maxM)));
    col.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const ground = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
  ground.receiveShadow = true;
  scene.add(ground);

  let built: ReturnType<typeof buildLayers> | undefined;
  if (lb) {
    built = buildLayers(parseLayers(lb), { at: local, groundZ, zScale, colors: pal, shadows: true });
    scene.add(built.group);
  }

  // the real sun at this place and time; below the horizon, the engraver's north-west light
  const sun = sunPosition(sunAt, view.lat, view.lon);
  const dir = sunVector(sun);
  scene.add(new THREE.HemisphereLight(pal.ambient, pal.ambient, pal.ambientK));
  const light = new THREE.DirectionalLight(0xffffff, pal.sunK);
  const target = local(view.lon, view.lat);
  const tz = groundZ(view.lon, view.lat);
  light.target.position.set(target.x, target.y, tz);
  light.position.set(target.x + dir.x * 20, target.y + dir.y * 20, tz + dir.z * 20);
  light.castShadow = sun.altitude > 2;
  const half = view.w * 0.75;
  Object.assign(light.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 60 });
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = 0.002;
  scene.add(light, light.target);

  const place = (width: number, height: number) => {
    const aspect = Math.max(0.3, width / height);
    camera.aspect = aspect;
    const hfov = 2 * Math.atan(Math.tan((30 * Math.PI) / 360) * aspect);
    const dist = view.w / 2 / Math.tan(hfov / 2);
    const tr = (view.tilt * Math.PI) / 180;
    const br = (view.bearing * Math.PI) / 180;
    camera.position.set(target.x - Math.sin(br) * Math.sin(tr) * dist, target.y - Math.cos(br) * Math.sin(tr) * dist, tz + Math.cos(tr) * dist);
    camera.up.set(Math.sin(br), Math.cos(br), 0);
    camera.lookAt(target.x, target.y, tz);
    camera.near = dist * 0.02;
    camera.far = dist * 20;
    camera.updateProjectionMatrix();
  };

  const render = (width: number, height: number) => {
    renderer.setSize(width, height, false);
    place(width, height);
    renderer.render(scene, camera);
  };

  /** where a lon/lat lands on the canvas, in CSS px (for the callouts) */
  const screenOf = (lon: number, lat: number, liftM = 0, width = 1, height = 1) => {
    const p = local(lon, lat);
    const v = new THREE.Vector3(p.x, p.y, groundZ(lon, lat) + liftM * zScale).project(camera);
    return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height };
  };

  return {
    render,
    screenOf,
    sun,
    dispose() {
      built?.dispose();
      g.dispose();
      renderer.dispose();
    },
  };
}

export { unproject };
