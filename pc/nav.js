// Finding the way: one distance map per destination, shared by everyone going there. Whole numbers only, so every computer agrees.
import { N } from './data.js';
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1], COST = [10, 10, 10, 10, 14, 14, 14, 14];
export const cell = (x, y) => (y | 0) * N + (x | 0);
export class Nav {
  constructor(map) { this.map = map; this.occ = new Int32Array(N * N); this.near = new Uint8Array(N * N); this.fields = new Map(); this.stale = true; }
  open(i) { return this.map.walk[i] === 1 && this.occ[i] === 0; }
  free(x, y) { return x >= 0 && y >= 0 && x < N && y < N && this.open(cell(x, y)); }
  put(id, x0, y0, s, on) { for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const i = (y0 + y) * N + x0 + x; if (on) this.occ[i] = id; else if (this.occ[i] === id) this.occ[i] = 0; } this.fields.clear(); this.stale = true; }
  hug() { if (!this.stale) return; this.stale = false; for (let i = 0; i < N * N; i++) { const x = i % N, y = (i / N) | 0; let n = 0; if (x && y && x < N - 1 && y < N - 1) for (let k = 0; k < 8; k++) if (!this.open(i + DY[k] * N + DX[k])) n = 1; this.near[i] = n; } } // cells against a wall cost a little more
  // goal: a cell, or -id for anything standing on cells marked with that id
  field(goal) {
    let f = this.fields.get(goal); if (f) { this.fields.delete(goal); this.fields.set(goal, f); return f; } this.hug(); if (this.fields.size > 70) this.fields.delete(this.fields.keys().next().value);
    f = new Int32Array(N * N).fill(1e9); const B = Array.from({ length: 32 }, () => []); let left = 0; const put = (i, d) => { f[i] = d; B[d & 31].push(i, d); left++; };
    if (goal >= 0) put(goal, 0); else for (let i = 0; i < N * N; i++) if (this.occ[i] === -goal) put(i, 0);
    for (let d = 0; left > 0; d++) { const q = B[d & 31]; for (let k = 0; k < q.length; k += 2) { left--; const i = q[k]; if (q[k + 1] !== d || f[i] !== d) continue; const x = i % N, y = (i / N) | 0, from = d === 0 || this.open(i);
      for (let n = 0; n < 8; n++) { const a = x + DX[n], b = y + DY[n]; if (a < 0 || b < 0 || a >= N || b >= N) continue; const j = b * N + a; if (!this.open(j) || !from) continue; if (n > 3 && (!this.open(y * N + a) || !this.open(b * N + x)) && d > 0) continue; const e = d + COST[n] + (this.near[j] ? 5 : 0); if (e < f[j]) put(j, e); } } q.length = 0; }
    this.fields.set(goal, f); return f;
  }
  line(x0, y0, x1, y1, r) { // can something this wide walk straight there?
    const dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy), n = Math.ceil(l / 0.45); if (!n) return true; const px = (-dy / l) * r, py = (dx / l) * r; for (let i = 0; i <= n; i++) { const x = x0 + (dx * i) / n, y = y0 + (dy * i) / n; if (!this.free(x + px, y + py) || !this.free(x - px, y - py)) return false; } return true; }
  // the point to steer at next: as far along the way as can be seen
  step(f, x, y, r) {
    let i = cell(x, y), bx = x, by = y; if (!this.open(i)) { const q = this.nearest(x, y); return q ? [q[0], q[1]] : null; } if (f[i] >= 1e9) return null; let got = false;
    for (let k = 0; k < 9; k++) { const cx = i % N, cy = (i / N) | 0; let b = -1, bd = f[i]; for (let n = 0; n < 8; n++) { const a = cx + DX[n], c = cy + DY[n]; if (a < 0 || c < 0 || a >= N || c >= N) continue; const j = c * N + a; if (f[j] >= bd || (!this.open(j) && f[j] !== 0)) continue; if (n > 3 && (!this.open(cy * N + a) || !this.open(c * N + cx))) continue; bd = f[j]; b = j; } if (b < 0) break; const nx = (b % N) + 0.5, ny = ((b / N) | 0) + 0.5; if (got && !this.line(x, y, nx, ny, r)) break; bx = nx; by = ny; got = true; i = b; if (!this.open(b)) break; }
    return got ? [bx, by] : null;
  }
  nearest(x, y, max = 14) { const cx = x | 0, cy = y | 0; if (this.free(x, y)) return [x, y]; for (let r = 1; r <= max; r++) { let b = null, bd = 1e9; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(i < 0 ? -i : i, j < 0 ? -j : j) !== r || !this.free(cx + i, cy + j)) continue; const dx = cx + i + 0.5 - x, dy = cy + j + 0.5 - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; b = [cx + i + 0.5, cy + j + 0.5]; } } if (b) return b; } return null; }
}
