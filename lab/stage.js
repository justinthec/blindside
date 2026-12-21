// The drawing board every prototype shares: map <-> screen, simple shapes, sparks, sounds. The second player sees the map turned round.
import { Sound } from '../sound.js';
export const YOU = '#ffc71f', FOE = '#8b45f5', INK = '#171a21', RED = '#f0452f';
export const KIND = { fire: { c: '#ff5238', name: 'Fire' }, leaf: { c: '#2fbf62', name: 'Leaf' }, water: { c: '#3b8cff', name: 'Water' } };
export const ICON = { fire: new Path2D('M1-12C2-6 9-3 9 4 9 9 5 12 0 12-5 12-9 9-9 4-9-1-6-3-5-7-4-3-2-2-1-1 0-5 0-8 1-12zM0 3C-2 5-3 6-3 8-3 10-1.5 11 0 11 1.5 11 3 10 3 8 3 6 2 5 0 3z'), leaf: new Path2D('M-10 11L-7 8C-9 0-4-9 10-11 9 3 1 10-6 9L-9 12zM-6 7.5L5-6 6-5-5 8.500z'), water: new Path2D('M0-12C4-6 9-1 9 4 9 9 5 12 0 12-5 12-9 9-9 4-9-1-4-6 0-12zM-5 3C-5 6-3 8-1 8.500L-1.500 6.500C-3 6-3.500 5-3.500 3z') };
export const svg = (k, size = 24) => ({ fire: `<svg viewBox="-13 -13 26 26" width="${size}" aria-hidden="true"><path fill-rule="evenodd" d="M1-12C2-6 9-3 9 4 9 9 5 12 0 12-5 12-9 9-9 4-9-1-6-3-5-7-4-3-2-2-1-1 0-5 0-8 1-12zM0 3C-2 5-3 6-3 8-3 10-1.5 11 0 11 1.5 11 3 10 3 8 3 6 2 5 0 3z"/></svg>`, leaf: `<svg viewBox="-13 -13 26 26" width="${size}" aria-hidden="true"><path fill-rule="evenodd" d="M-10 11L-7 8C-9 0-4-9 10-11 9 3 1 10-6 9L-9 12zM-6 7.500L5-6 6-5-5 8.500z"/></svg>`, water: `<svg viewBox="-13 -13 26 26" width="${size}" aria-hidden="true"><path fill-rule="evenodd" d="M0-12C4-6 9-1 9 4 9 9 5 12 0 12-5 12-9 9-9 4-9-1-4-6 0-12zM-5 3C-5 6-3 8-1 8.500L-1.500 6.500C-3 6-3.500 5-3.500 3z"/></svg>` })[k];
export const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('blindside-lab-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('blindside-lab-' + k, JSON.stringify(v)); } catch { /* private window */ } } };
export const audio = new Sound(store.get('sfx', true), store.get('music', true));
const FONT = 'ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', TAU = Math.PI * 2;
export class Stage {
  constructor(cv, G, demo = false) { Object.assign(this, { cv, g: cv.getContext('2d'), G, W: G.W, H: G.H, demo, me: 0, C: 30, ox: 0, oy: 0, now: 0, k: 1, parts: [], shake: 0, sim: null, act: () => {}, said: '' }); }
  size(w, h, pad = { t: 0, b: 0 }, z = 1) { this.dpr = Math.min(devicePixelRatio || 1, 2) / z; w *= z; h *= z; this.w = w; this.h = h; this.cv.width = Math.round(w * this.dpr); this.cv.height = Math.round(h * this.dpr); const m = this.demo ? 0 : 6; this.C = Math.min((w - 2 * m) / this.W, (h - pad.t - pad.b) / this.H); this.ox = (w - this.C * this.W) / 2; this.oy = pad.t + (h - pad.t - pad.b - this.C * this.H) * (this.G.tips && !this.demo ? 0.1 : 0.5); }
  sx(x) { return this.ox + (this.me ? this.W - x : x) * this.C; } sy(y) { return this.oy + (this.me ? this.H - y : y) * this.C; }
  map(px, py) { const x = (px - this.ox) / this.C, y = (py - this.oy) / this.C; return this.me ? { x: this.W - x, y: this.H - y } : { x, y }; }
  side(t) { return t === this.me ? YOU : FOE; }
  at(o) { const k = this.k; return o.px === undefined ? [this.sx(o.x), this.sy(o.y)] : [this.sx(o.px + (o.x - o.px) * k), this.sy(o.py + (o.y - o.py) * k)]; } // a moving thing, between two steps
  open(bg) { const g = this.g, C = this.C; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, this.w, this.h); if (this.shake > 0.3) g.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake); g.save(); g.beginPath(); g.roundRect(this.ox, this.oy, C * this.W, C * this.H, this.demo ? 0 : 12); g.clip(); g.fillStyle = bg; g.fillRect(this.ox, this.oy, C * this.W, C * this.H); }
  close() { this.g.restore(); }
  disc(X, Y, r, c, line = 0, lc = INK) { const g = this.g; g.beginPath(); g.arc(X, Y, Math.max(0, r), 0, TAU); g.fillStyle = c; g.fill(); if (line) { g.lineWidth = line; g.strokeStyle = lc; g.stroke(); } }
  ring(X, Y, r, c, w, from = 0, part = 1) { const g = this.g; g.beginPath(); g.arc(X, Y, Math.max(0, r), from, from + TAU * part); g.lineWidth = w; g.lineCap = 'round'; g.strokeStyle = c; g.stroke(); }
  box(X, Y, w, h, r, c, line = 0, lc = INK) { const g = this.g; g.beginPath(); g.roundRect(X, Y, w, h, r); g.fillStyle = c; g.fill(); if (line) { g.lineWidth = line; g.strokeStyle = lc; g.stroke(); } }
  line(pts, c, w, dash, run = 0) { if (pts.length < 2) return; const g = this.g; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.setLineDash(dash || []); g.lineDashOffset = -this.now * run; g.stroke(); g.setLineDash([]); }
  arrow(X, Y, a, r, c) { const g = this.g; g.save(); g.translate(X, Y); g.rotate(a); g.beginPath(); g.moveTo(r, 0); g.lineTo(-r * 0.7, -r * 0.8); g.lineTo(-r * 0.7, r * 0.8); g.closePath(); g.lineJoin = 'round'; g.lineWidth = r * 0.5; g.strokeStyle = c; g.stroke(); g.fillStyle = c; g.fill(); g.restore(); }
  text(s, X, Y, size, c, edge = INK, w = 0.28) { const g = this.g; g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (edge) { g.lineWidth = size * w; g.strokeStyle = edge; g.strokeText(s, X, Y); } g.fillStyle = c; g.fillText(s, X, Y); }
  icon(k, X, Y, r, c = INK) { const g = this.g; g.save(); g.translate(X, Y); g.scale(r / 13, r / 13); g.fillStyle = c; g.fill(ICON[k], 'evenodd'); g.restore(); }
  fx(p) { if (this.parts.length < 160) this.parts.push({ t: 0, T: 0.4, ...p }); } // k: ring | spark | text | line, in map tiles
  pop(x, y, c, r = 0.8, n = 8) { this.fx({ k: 'ring', x, y, c, r, T: 0.4 }); this.fx({ k: 'spark', x, y, c, r: r * 1.1, n, s: Math.random() * 6, T: 0.4 }); }
  sound(n, x, y) { if (!this.demo) audio.play(n, x === undefined ? undefined : (this.me ? this.W - x : x) - this.W / 2, y === undefined ? undefined : 0); }
  effects(dt) {
    const g = this.g, C = this.C; for (const p of this.parts) { p.t += dt; if (p.t < 0) continue; const q = Math.min(1, p.t / p.T), X = this.sx(p.x), Y = this.sy(p.y);
      if (p.k === 'ring') { g.globalAlpha = 1 - q; this.ring(X, Y, p.r * C * (0.35 + 0.65 * q), p.c, 7 * (1 - q) + 0.5); g.globalAlpha = 1; }
      else if (p.k === 'spark') for (let i = 0; i < p.n; i++) { const a = p.s + (i * TAU) / p.n + (i % 3) * 0.3, d = p.r * C * q * (0.6 + (i % 4) * 0.15); this.disc(X + Math.cos(a) * d, Y + Math.sin(a) * d, (1 - q) * C * 0.09 + 0.3, p.c); }
      else if (p.k === 'line') { g.globalAlpha = 1 - q; this.line([[X, Y], [this.sx(p.x2), this.sy(p.y2)]], p.c, (p.w || 4) * (1 - q) + 1); g.globalAlpha = 1; }
      else this.text(p.s, X, Y - q * C * 0.7, C * (p.size || 0.5) * (q < 0.15 ? 0.6 + q * 2.7 : 1), p.c); }
    this.parts = this.parts.filter((p) => p.t < p.T); this.shake *= Math.exp(-dt * 9);
  }
}
