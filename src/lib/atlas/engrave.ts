import * as THREE from "three";

/** The atlas's one material: the banknote engraving of bust-scene.ts, applied to
 *  the ground. Near-horizontal screen lines are bent by the true height, their
 *  width carries the tone, and the tone is the real sun on that slope. Contour
 *  lines every `uContour` metres are the second family. Water (height ≈ 0) gets
 *  even, unbent lines, the engraver's convention for a river or the sea. The
 *  plate fades out in an oval at its edges, as the portrait plates do. Paper is
 *  never painted: everything below the ink threshold is discarded. */

const VERT = /* glsl */ `
  attribute float aHeight;
  attribute vec2 aUv;
  varying vec3 vN;
  varying float vH;
  varying vec2 vUv;
  void main() {
    vN = normalize(normal);
    vH = aHeight;
    vUv = aUv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uInk;
  uniform vec3 uSun;       // unit vector toward the sun, world (x east, y north, z up)
  uniform float uDpr;
  uniform float uLightInk; // 1 on the night edition: ink follows the light
  uniform float uFade;
  uniform float uRelief;   // screen px of line displacement per metre
  uniform float uContour;  // metres between contour lines
  uniform float uSpacing;  // px between engraving lines
  varying vec3 vN;
  varying float vH;
  varying vec2 vUv;

  float lineAA(float coord, float spacing, float w) {
    float d = abs(fract(coord / spacing) - 0.5) * spacing;
    float aa = fwidth(coord) * 0.9 + 0.4;
    return 1.0 - smoothstep(w * 0.5 - aa, w * 0.5 + aa, d);
  }

  void main() {
    vec3 N = normalize(vN);
    float lit = clamp(dot(N, uSun), 0.0, 1.0);
    // relative to flat ground under the same sun, so a lit slope reads light
    // and a slope turned away reads dark, whatever the sun's height
    float flatLit = max(uSun.z, 0.05);
    float shade = clamp((flatLit - lit) * 1.5, -1.0, 1.0);
    // capped well short of solid: the deepest shadow stays a tone, never a blot
    float k = mix(clamp(0.11 + shade * 0.6, 0.0, 0.6), clamp(0.11 - shade * 0.6, 0.0, 0.6), uLightInk);

    vec2 sp = gl_FragCoord.xy / uDpr;
    float water = 1.0 - smoothstep(0.4, 1.2, vH);

    float coord = sp.y + sp.x * 0.055 + vH * uRelief * (1.0 - water);
    float ink = lineAA(coord, uSpacing, mix(k * 5.0, 1.1, water));

    // a second family crosses the deepest shadows only
    // not in the night edition: light lines crossing on dark paper read as a moiré grid
    float c = clamp((k - 0.48) / 0.12, 0.0, 1.0) * 0.6 * (1.0 - water) * (1.0 - uLightInk);
    ink = max(ink, lineAA(sp.x - sp.y * 0.1 - vH * uRelief * 0.7, uSpacing * 0.85, c * 2.6) * step(0.002, c));

    // contour lines, every fifth one heavier
    float ch = vH / uContour;
    float cd = abs(fract(ch - 0.5) - 0.5) / max(fwidth(ch), 1e-4);
    float major = step(abs(mod(floor(ch + 0.5), 5.0)), 0.5);
    float contour = (1.0 - smoothstep(0.4, 1.4 + major * 0.6, cd)) * (0.22 + major * 0.33) * (1.0 - water);
    ink = max(ink, contour);

    // the oval vignette that closes the plate
    vec2 q = (vUv - 0.5) * vec2(1.0, 1.0);
    float r = length(q * vec2(1.0, 1.15)) * 2.0;
    float vig = 1.0 - smoothstep(0.55, 0.98, r);

    // at most the muted ink: the plate sits behind the type, never louder than it
    float a = ink * vig * uFade * 0.78;
    if (a < 0.02) discard;
    gl_FragColor = vec4(uInk, a);
  }
`;

export type Sun = { altitude: number; azimuth: number };

/** World vector toward the sun. Below the horizon, the engraver's convention:
 *  a low light from the north-west, so night still reads as relief. */
export function sunVector(sun: Sun): THREE.Vector3 {
  const s = sun.altitude > 2 ? sun : { altitude: 22, azimuth: 315 };
  const alt = (s.altitude * Math.PI) / 180;
  const az = (s.azimuth * Math.PI) / 180;
  return new THREE.Vector3(Math.sin(az) * Math.cos(alt), Math.cos(az) * Math.cos(alt), Math.sin(alt)).normalize();
}

export function createEngraveMaterial(opts: { relief: number; contour: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: true,
    extensions: { derivatives: true } as never,
    uniforms: {
      uInk: { value: new THREE.Color("#191510") },
      uSun: { value: sunVector({ altitude: 40, azimuth: 200 }) },
      uDpr: { value: 1 },
      uLightInk: { value: 0 },
      uFade: { value: 1 },
      uRelief: { value: opts.relief },
      uContour: { value: opts.contour },
      uSpacing: { value: 6 },
    },
  });
}

export function setSun(m: THREE.ShaderMaterial, sun: Sun) {
  (m.uniforms.uSun.value as THREE.Vector3).copy(sunVector(sun));
}
