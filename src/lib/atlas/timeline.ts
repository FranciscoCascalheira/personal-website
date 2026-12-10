/** The atlas's clock: where the scroll stands in the journey. Each station
 *  holds the camera while its panel is centred (a stop), and the rest of the
 *  leg is the flight to the next one. Pure, so the scroll, the tests and the
 *  reduced-motion cut all read the same timeline. */

export type Leg = {
  /** station index the camera leaves (or rests on) */
  from: number;
  /** station index the camera reaches (equals from during a stop) */
  to: number;
  /** flight position, 0 → 1; 0 during a stop */
  t: number;
  dwell: boolean;
  /** slow drift, −1 → 1 across a stop and 1 → −1 across a flight: continuous */
  orbit: number;
};

/** share of each station's scroll leg spent resting on it */
export const DWELL = 0.6;

export function stationTimeline(progress: number, count: number, dwell = DWELL): Leg {
  const last = count - 1;
  const p = Math.min(last, Math.max(0, progress));
  const half = dwell / 2;
  const i = Math.round(p);
  const off = p - i; // −0.5 … 0.5 around the nearest station
  if (Math.abs(off) <= half) return { from: i, to: i, t: 0, dwell: true, orbit: off / half };
  const from = off > 0 ? i : i - 1;
  const t = (p - from - half) / (1 - dwell);
  return { from, to: from + 1, t, dwell: false, orbit: 1 - 2 * t };
}
