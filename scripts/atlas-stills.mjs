// The case covers' stills: one picture of the atlas per station, shown on
// phones and under reduced motion (src/components/CaseAtlasCover.tsx).
//
// Capture (by hand, no browser dependency in the repo): open
// /?atlas=on&sun=2026-12-10T15:00:00Z at 1440x718, 2x (the stage's slot is
// then 680x510, the cover's 4:3), wait for the first frame, set the frame's
// mask-image to none (the cover's slot puts the oval back), hide the readout
// and the top bar, scroll each [data-atlas-station] panel to the screen's
// middle (Porto is panel 1, the Câmara, not the hero), wait until the frame
// settles (slow under swiftshader), and screenshot the viewport as
// <dir>/raw-<id>.png. A cover that lights its relief with a lift (LIFT in
// src/components/CaseAtlasCover.tsx; luxembourg 1.2) is captured with the same
// lift: add `&lift=<LIFT>` to the URL for that station (the script prints it).
// Then:
//
//   node scripts/atlas-stills.mjs <dir> [<id>=<top>...]
//
// crops the frame's rect (CSS px from the viewport top, 64 by default; the
// last panel lifts it, FEUP was 35) and writes public/atlas/stills/<id>.webp,
// 1200 px wide. Each must stay at or under 120 kB.
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";

const [dir, ...tops] = process.argv.slice(2);
if (!dir) throw new Error("usage: node scripts/atlas-stills.mjs <dir> [<id>=<top>...]");
const top = Object.fromEntries(tops.map((t) => t.split("=")).map(([k, v]) => [k, Number(v)]));
const MAX = 120 * 1024;

// single source of truth: the lifts the covers apply live
const lifts = JSON.parse(
  readFileSync("src/components/CaseAtlasCover.tsx", "utf8").match(/const LIFT[^=]*=\s*(\{[^}]*\})/)[1].replace(/(\w+):/g, '"$1":'),
);
for (const [id, k] of Object.entries(lifts)) console.log(`${id}: capture with /?atlas=on&sun=2026-12-10T15:00:00Z&lift=${k}`);

for (const id of ["porto", "alges", "luxembourg", "feup"]) {
  const out = `public/atlas/stills/${id}.webp`;
  const y = (top[id] ?? 64) * 2;
  // step the quality down until it fits the budget
  for (const q of [78, 70, 62, 55]) {
    execFileSync("convert", [`${dir}/raw-${id}.png`, "-crop", `1360x1020+1440+${y}`, "+repage", "-resize", "1200x", "-quality", String(q), out]);
    if (statSync(out).size <= MAX) break;
  }
  const kb = statSync(out).size / 1024;
  console.log(`${out} ${kb.toFixed(0)} kB${kb * 1024 > MAX ? "  OVER BUDGET" : ""}`);
}
