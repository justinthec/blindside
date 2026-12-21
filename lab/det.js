// Maths that gives the same bits in every browser (only + - * / and sqrt), so two devices can run the same match from orders alone.
export const hyp = (x, y) => Math.sqrt(x * x + y * y);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export class Rng {
  constructor(seed) { this.s = seed >>> 0 || 1; }
  next() { let t = (this.s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
}
// turn the unit vector (o.fx, o.fy) towards (tx, ty) by at most a (radians, small)
export function turnTo(o, tx, ty, a) {
  const l = hyp(tx, ty); if (l < 1e-6) return; tx /= l; ty /= l;
  const dot = o.fx * tx + o.fy * ty, cross = o.fx * ty - o.fy * tx;
  if (dot > 0 && Math.abs(cross) <= a) { o.fx = tx; o.fy = ty; return; }
  const s = cross >= 0 ? a : -a, nx = o.fx - o.fy * s, ny = o.fy + o.fx * s, n = hyp(nx, ny); o.fx = nx / n; o.fy = ny / n;
}
// red burns green, green drinks blue, blue puts out red
export const TYPES = ['fire', 'leaf', 'water'];
export const BEATS = { fire: 'leaf', leaf: 'water', water: 'fire' }, LOSES = { leaf: 'fire', water: 'leaf', fire: 'water' };
export const mult = (a, b) => (a === b ? 1 : BEATS[a] === b ? 2 : 0.5);
export const num = (v, a, b) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : null);
