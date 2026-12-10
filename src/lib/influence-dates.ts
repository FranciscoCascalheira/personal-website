/** A figure's lifespan in signed years (BC negative) from the map's own date
 *  strings: "1912–1954", "c. 428–348 BC", "c. 4 BC–AD 65", "c. 8th century BC",
 *  "b. 1938" (living: `to` is null). */
export function lifespan(dates: string): { from: number; to: number | null } {
  const s = dates.replace(/^c\.\s*/, "").trim();
  const century = s.match(/^(\d+)(?:st|nd|rd|th) century( BC)?$/);
  if (century) {
    const n = Number(century[1]);
    return century[2] ? { from: -n * 100, to: -(n - 1) * 100 - 1 } : { from: (n - 1) * 100 + 1, to: n * 100 };
  }
  const born = s.match(/^b\.\s*(\d+)$/);
  if (born) return { from: Number(born[1]), to: null };
  const m = s.match(/^(\d+)(\s*BC)?\s*–\s*(?:AD\s*)?(\d+)(\s*BC)?$/);
  if (!m) throw new Error(`unreadable dates: ${dates}`);
  const bothBC = !!m[4];
  const from = Number(m[1]) * (m[2] || bothBC ? -1 : 1);
  const to = Number(m[3]) * (bothBC ? -1 : 1);
  return { from, to };
}

/** Any list of dated figures, oldest first. */
export const byBirth = <T extends { dates: string }>(list: readonly T[]): T[] =>
  [...list].sort((a, b) => lifespan(a.dates).from - lifespan(b.dates).from);
