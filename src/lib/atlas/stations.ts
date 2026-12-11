import { project } from "./project.ts";
import { fifthStop } from "./fifth.ts";

/** The atlas's stations: one per place where the work happened. Every position
 *  is in atlas km relative to ORIGIN (central Porto), so float32 stays exact at
 *  every station and the camera can fly between them on one plane. */

/** The public figures the work cites: positions in production and how many are filled. */
export const PLACEMENTS = { positions: 99, placed: 60 } as const;

export const ORIGIN = project(-8.61, 41.15);

export const local = (lon: number, lat: number) => {
  const p = project(lon, lat);
  return { x: p.x - ORIGIN.x, y: p.y - ORIGIN.y };
};

export type Station = {
  id: "porto" | "alges" | "luxembourg" | "feup" | "fifth";
  /** which relief file the station stands on */
  relief: "porto" | "alges" | "luxembourg" | "base";
  lon: number;
  lat: number;
  /** visible width at rest, km */
  w: number;
  /** degrees from straight down */
  tilt: number;
  /** degrees, camera heading clockwise from north */
  bearing: number;
  place: string;
};

export const stations: Station[] = [
  // the hero: the whole city and fig. 0's network over it
  { id: "porto", relief: "porto", lon: -8.618, lat: 41.157, w: 15, tilt: 36, bearing: 0, place: "Porto" },
  // the Porto panel: down to the city hall, so arriving there is a move
  { id: "porto", relief: "porto", lon: -8.6107, lat: 41.1502, w: 5.5, tilt: 50, bearing: -12, place: "Porto" },
  { id: "alges", relief: "alges", lon: -9.2276, lat: 38.6958, w: 3.2, tilt: 52, bearing: 20, place: "Algés, Lisbon" },
  { id: "luxembourg", relief: "luxembourg", lon: 6.13, lat: 49.81, w: 108, tilt: 38, bearing: -6, place: "Luxembourg" },
  { id: "feup", relief: "porto", lon: -8.5963, lat: 41.1779, w: 2.4, tilt: 55, bearing: 25, place: "FEUP, Porto" },
  // after the degree: not a place yet (fifth.ts)
  fifthStop,
];

/** The phone band's still: a wide, short strip, so it sits between the city
 *  hall and the Douro to hold both, with the Ribeira and the bridges. */
export const band: Station = { id: "porto", relief: "porto", lon: -8.6115, lat: 41.1418, w: 3.4, tilt: 34, bearing: 0, place: "Porto" };

/** Per-relief rendering: vertical exaggeration, contour interval (m) and how
 *  far the engraving lines bend per metre of height (screen px). */
export const reliefStyle = {
  porto: { exaggeration: 2.6, contour: 20, bend: 0.22 },
  alges: { exaggeration: 2.6, contour: 20, bend: 0.3 },
  luxembourg: { exaggeration: 3.5, contour: 100, bend: 0.03 },
  base: { exaggeration: 6, contour: 400, bend: 0 },
} as const;

/** NOS Alive: the bars FR Eventos ran, all on the platform (the site cites 18). */
export const BARS = 18;

/** The station each case study stands at: its page claims the atlas there. */
export const caseStation = { opportonities: 1, unispot: 2, "network-planner": 3, engineher: 4, keyblitz: 4 } as const;
