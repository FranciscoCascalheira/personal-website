import { lifespan } from "./influence-dates.ts";

/** What the Turing head writes under a cell as it passes: the figure's birth
 *  year in binary, the same order the tape is sorted by. */
export function birthBits(dates: string): string {
  const y = lifespan(dates).from;
  return (y < 0 ? "−" : "") + Math.abs(y).toString(2);
}
