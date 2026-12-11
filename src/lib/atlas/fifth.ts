import { easePress } from "../ease.ts";
import { ATLAS_MASK } from "../screen.ts";
import { LOCATOR, locatorXY } from "./locator.ts";
import { project, unproject } from "./project.ts";
import type { Station } from "./stations.ts";

/** The fifth place, which does not exist yet. The camera rises straight up over
 *  FEUP until the whole sheet is in view, the sheet shrinks into a dot, and the
 *  page draws the rest of a question mark above it. It never takes a heading:
 *  nothing here may point at a city, a country or a company. Pure, so the
 *  scene (in its worker), the page and the tests read the same numbers. */

/** what base.bin covers (its header) */
export const SHEET = { west: -10, south: 36, east: 8.5, north: 52 };

/** The stop the camera ends on: the middle of the sheet, seen from straight above.
 *  Not a place, so it is not written like one in stations.ts. */
export const fifthStop: Station = {
  id: "fifth",
  relief: "base",
  lon: (SHEET.west + SHEET.east) / 2,
  lat: unproject(0, (project(0, SHEET.south).y + project(0, SHEET.north).y) / 2).lat,
  w: 2800,
  tilt: 0,
  bearing: 0,
  place: "Not yet surveyed",
};

/** past this width the instruments stop claiming a position */
export const VAGUE_KM = 500;

const ramp = (p: number, a: number, b: number) => Math.min(1, Math.max(0, (p - a) / (b - a)));

export function fifthPhase(p: number) {
  const shrink = ramp(p, 4.7, 4.82); // after the flight lands: the whole sheet is seen first
  return {
    /** the oval shrinking to a dot; exactly 0 before it, which the bisection in easePress is not */
    e: shrink > 0 ? easePress(shrink) : 0,
    /** the stroke, linear: a pen at constant speed */
    k: ramp(p, 4.84, 4.95),
    /** the words, only once the question mark is complete */
    text: ramp(p, 4.95, 5),
  };
}

/** the glyph in a 300×480 box, drawn from the stem's foot to the hook's tip */
export const Q_PATH =
  "M150 372 L150 338 C150 302 160 284 186 266 C228 238 262 206 262 140 C262 72 214 24 152 24 C92 24 52 62 50 120";
/** the box's place in the atlas slot (shares of its height) and the dot inside it */
export const Q_BOX = { w: 300, h: 480, top: 0.06, height: 0.84, dot: { x: 150, y: 430, r: 46 } };

/** the dot in a W×H atlas slot, CSS px */
export function dotOf(W: number, H: number) {
  const s = (Q_BOX.height * H) / Q_BOX.h;
  return { x: W / 2, y: Q_BOX.top * H + Q_BOX.dot.y * s, r: Q_BOX.dot.r * s, s };
}

/** the scene's zoom and shift, so the sheet stays inscribed in the shrinking oval */
export function lens(e: number, W: number, H: number) {
  const d = dotOf(W, H);
  const R0 = Math.min(W, H) / 2;
  return { scale: 1 + (d.r / R0 - 1) * e, offsetY: (H / 2 - d.y) * e };
}

/** the atlas frame's mask at progress p: the page's oval, closing into the dot */
export function fifthMask(p: number, W: number, H: number): string {
  const { e } = fifthPhase(p);
  if (e <= 0 || !W || !H) return ATLAS_MASK;
  const d = dotOf(W, H);
  const L = (a: number, b: number) => a + (b - a) * e;
  return `radial-gradient(${L(W / 2, d.r).toFixed(1)}px ${L(H / 2, d.r).toFixed(1)}px at ${(W / 2).toFixed(1)}px ${L(H / 2, d.y).toFixed(1)}px, #000 ${L(72, 97).toFixed(1)}%, transparent)`;
}

/** a coordinate with only the decimals the view's width can honestly claim */
export function vagueDeg(v: number, pos: string, neg: string, widthKm: number) {
  if (widthKm >= VAGUE_KM) return "??.????° ?";
  const d = widthKm < 10 ? 4 : widthKm < 50 ? 3 : widthKm < 150 ? 2 : widthKm < 300 ? 1 : 0;
  // cut, never rounded: 8.6 must not read as "9.????"
  const full = Math.abs(v).toFixed(4);
  const n = full.slice(0, full.indexOf(".") + 1 + d);
  return `${n}${"?".repeat(4 - d)}° ${v >= 0 ? pos : neg}`;
}

/** the locator's sheet inside the static figure's dot: centred, its diagonal
 *  nearly the diameter, so the year's places stay in the circle */
export const DOT_SHEET = (() => {
  const k = (2 * Q_BOX.dot.r) / 170;
  return { x: Q_BOX.dot.x - (LOCATOR.w * k) / 2, y: Q_BOX.dot.y - (LOCATOR.h * k) / 2, w: LOCATOR.w * k, h: LOCATOR.h * k, k };
})();

/** a lon/lat as a point inside the static figure's dot */
export function inDot(lon: number, lat: number) {
  const p = locatorXY(lon, lat);
  return { x: DOT_SHEET.x + p.x * DOT_SHEET.k, y: DOT_SHEET.y + p.y * DOT_SHEET.k };
}
