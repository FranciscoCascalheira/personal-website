/** The house curve, cubic-bezier(0.22, 1, 0.36, 1) (--ease-press), solved for x. */
export function easePress(x: number): number {
  const t0 = Math.min(1, Math.max(0, x));
  const bez = (t: number, a: number, b: number) =>
    3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  let lo = 0,
    hi = 1,
    t = t0;
  for (let i = 0; i < 24; i++) {
    t = (lo + hi) / 2;
    if (bez(t, 0.22, 0.36) < t0) lo = t;
    else hi = t;
  }
  return bez(t, 1, 1);
}
