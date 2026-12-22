// The battlefield: levels 0 (low) to 2 (high), ramps, cliffs, ore, vents, eyes and portals. One half is made here and turned half round.
import { N } from './data.js';
const C = N / 2;
export function makeMap() {
  const lv = new Float32Array(N * N).fill(1), walk = new Uint8Array(N * N).fill(1), ramp = new Uint8Array(N * N), low = new Uint8Array(N * N), at = (x, y) => y * N + x, inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
  const both = (f) => (x, y) => { if (!inside(x, y)) return; f(at(x, y)); f(at(N - 1 - x, N - 1 - y)); };
  const blob = (cx, cy, rx, ry, f, p = 2.6) => { const g = both(f); for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (Math.abs((x + 0.5 - cx) / rx) ** p + Math.abs((y + 0.5 - cy) / ry) ** p <= 1) g(x, y); };
  const set = (l) => (i) => { lv[i] = l; }, block = (i) => { walk[i] = 0; };
  // the middle is low ground, the bases sit above it. You start bottom left
  blob(C, C, 31, 25, set(0), 2.3); blob(66, 72, 20, 12, set(0), 2.2);
  blob(17.5, 94.5, 18, 18.5, set(2), 3.4); // main
  // a ramp from high to low: full width w, from (x0,y0) to (x1,y1)
  const slope = (x0, y0, x1, y1, w, a, b) => { const dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy), g = (x, y, v) => { if (!inside(x, y)) return; for (const [i] of [[at(x, y)], [at(N - 1 - x, N - 1 - y)]]) { lv[i] = v; ramp[i] = 1; walk[i] = 1; } }; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const px = x + 0.5 - x0, py = y + 0.5 - y0, t = (px * dx + py * dy) / l, s = Math.abs(px * dy - py * dx) / l; if (t >= -0.5 && t <= l + 0.5 && s <= w / 2) g(x, y, a + (b - a) * Math.max(0, Math.min(1, t / l))); } };
  slope(33.5, 84.5, 40.5, 84.5, 6, 2, 1); // main to natural
  slope(48, 80.5, 52, 73, 10, 1, 0); slope(23.5, 60, 31, 57, 9, 1, 0); slope(82, 85.5, 80, 78, 9, 1, 0); // natural, third and fourth to the middle
  // rocks and pillars
  for (const [x, y, a, b] of [[67, 99, 3.4, 13], [64, 84.5, 4, 2.6], [36, 73.5, 3.4, 2.6], [56, 66, 3.6, 2.2], [40, 52, 2.2, 3.4], [47, 60, 2.2, 2.2], [66, 76, 2.4, 2.4], [14, 72.5, 7, 2], [6, 49, 3.5, 2.6], [25, 47, 3.4, 2.2], [92, 88, 2.6, 4], [99, 101, 5, 3], [104, 84, 4, 2.4]]) blob(x, y, a, b, block);
  // cliffs: no walking where the ground jumps. The edge of the map is rock too
  const h = (x, y) => lv[at(x, y)], cliff = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if (x < 3 || y < 3 || x > N - 4 || y > N - 4) { walk[at(x, y)] = 0; continue; } for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) if (Math.abs(h(x, y) - h(x + a, y + b)) > 0.55) { cliff.push(at(x, y)); break; } } for (const i of cliff) walk[i] = 0;
  // bases: a Core spot, 8 ore patches in an arc behind it, 2 vents
  const res = [], bases = [], base = (cx, cy, ax, ay, main) => { // (ax, ay): the way the ore lies
    for (const f of [0, 1]) { const m = (x, y) => (f ? [N - x, N - y] : [x, y]), [bx, by] = m(cx, cy), b = { x: bx, y: by, main: main && !f ? 0 : main ? 1 : -1, ore: [], vents: [] }, l = Math.sqrt(ax * ax + ay * ay), ux = ax / l, uy = ay / l, px = -uy, py = ux;
      for (const [k, d] of [[-5.4, 5.2], [-3.8, 6.4], [-2.2, 7.1], [-0.7, 6.3], [0.8, 7.2], [2.4, 6.5], [4, 6.9], [5.5, 5.4]]) { const [x, y] = m(Math.round(cx + ux * d + px * k), Math.round(cy + uy * d + py * k)); b.ore.push([x, y]); res.push({ k: 'ore', x, y }); }
      for (const s of [-1, 1]) { const [x, y] = m(Math.round(cx + px * 7.6 * s - ux * 0.6) + 0.5, Math.round(cy + py * 7.6 * s - uy * 0.6) + 0.5); b.vents.push([x, y]); res.push({ k: 'vent', x, y }); }
      bases.push(b); } };
base(17.5, 95.5, -0.6, 0.8, true); base(49.5, 95.5, 0.05, 1); base(15.5, 60.5, -1, 0.05); base(82.5, 96.5, 0.1, 1); base(71.5, 65.5, 0.95, 0.2);
  for (const b of bases) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const i = at(Math.floor(b.x + x), Math.floor(b.y + y)); walk[i] = 1; }
  for (let i = 0; i < N * N; i++) low[i] = Math.round(lv[i]);
  const eyes = [[37.5, 63.5], [74.5, 48.5]].map(([x, y]) => ({ x, y })), ports = [[[14.5, 41.5], [97.5, 70.5]]];
  for (const o of [...eyes.map((e) => [e.x, e.y]), ...ports.flat()]) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) walk[at(Math.floor(o[0] + x), Math.floor(o[1] + y))] = 1;
  return { lv, walk, ramp, low, bases, res, eyes, ports };
}
