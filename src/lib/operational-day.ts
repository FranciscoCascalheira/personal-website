/** The operational day: a night that runs past midnight stays one day.
 *  Hours are the repo's "YYYY-MM-DDTHH" Lisbon wall-clock keys; July has no
 *  clock change, so plain UTC arithmetic is exact here. */
export function operationalDay(hour: string, cutoff: number): string {
  const [y, m, d] = hour.slice(0, 10).split("-").map(Number);
  const hh = Number(hour.slice(11, 13));
  return new Date(Date.UTC(y, m - 1, d, hh - cutoff)).toISOString().slice(0, 10);
}

export function splitByDay(
  hours: readonly { h: string; n: number }[],
  cutoff: number,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { h, n } of hours) {
    const day = operationalDay(h, cutoff);
    out[day] = (out[day] ?? 0) + n;
  }
  return out;
}
