export type View = { x: number; y: number; w: number };

export function flight(a: View, b: View, rho = 1.42) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const u1 = Math.hypot(dx, dy);
  const w0 = a.w, w1 = b.w, r2 = rho * rho;
  if (u1 < 1e-9) {
    const k = Math.log(w1 / w0);
    return { length: Math.abs(k) / rho, at: (t: number): View => ({ x: a.x, y: a.y, w: w0 * Math.exp(k * t) }) };
  }
  const bi = (i: 0 | 1) => {
    const wi = i ? w1 : w0;
    return (w1 * w1 - w0 * w0 + (i ? -1 : 1) * r2 * r2 * u1 * u1) / (2 * wi * r2 * u1);
  };
  const r = (i: 0 | 1) => { const bb = bi(i); return Math.log(Math.sqrt(bb * bb + 1) - bb); };
  const r0 = r(0), r1 = r(1);
  const S = (r1 - r0) / rho;
  return {
    length: S,
    at(t: number): View {
      const s = t * S;
      const u = (w0 / r2) * (Math.cosh(r0) * Math.tanh(rho * s + r0) - Math.sinh(r0));
      const w = (w0 * Math.cosh(r0)) / Math.cosh(rho * s + r0);
      return { x: a.x + (dx * u) / u1, y: a.y + (dy * u) / u1, w };
    },
  };
}
