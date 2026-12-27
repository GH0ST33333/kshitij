/** What the camera sees: a centre and how much of the world fits across the screen. */
export interface View {
  x: number;
  y: number;
  w: number;
}

/**
 * The gentlest way from one view to another: pull back, travel, close in.
 * After van Wijk and Nuij, "Smooth and efficient zooming and panning".
 */
export function flight(a: View, b: View, rho = 1.3) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  const d1 = Math.sqrt(d2);
  const r2 = rho * rho;
  if (d1 < 1e-6 * a.w) {
    const S = Math.log(b.w / a.w) / rho;
    const at = (t: number): View => ({ x: a.x + t * dx, y: a.y + t * dy, w: a.w * Math.exp(rho * t * S) });
    return { at, length: Math.abs(S) };
  }
  const b0 = (b.w * b.w - a.w * a.w + r2 * r2 * d2) / (2 * a.w * r2 * d1);
  const b1 = (b.w * b.w - a.w * a.w - r2 * r2 * d2) / (2 * b.w * r2 * d1);
  const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0);
  const r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
  const S = (r1 - r0) / rho;
  const at = (t: number): View => {
    if (t <= 0) return a;
    if (t >= 1) return b;
    const s = t * S;
    const c = Math.cosh(r0);
    const u = (a.w / (r2 * d1)) * (c * Math.tanh(rho * s + r0) - Math.sinh(r0));
    return { x: a.x + u * dx, y: a.y + u * dy, w: (a.w * c) / Math.cosh(rho * s + r0) };
  };
  return { at, length: Math.abs(S) };
}
