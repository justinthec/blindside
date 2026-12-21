// FLOODGATE: two streams of units run from your gate to theirs. You bend the streams, colour them, dam them and let them go. Rules only.
import { hyp, clamp, Rng, TYPES, LOSES, mult, num } from './det.js';
export const W = 9, H = 14, K = 24; // K: a stream is K + 1 points at even heights
export const GATE = [{ x: 4.5, y: 13.1 }, { x: 4.5, y: 0.9 }], ROCKS = [{ x: 4.5, y: 7, r: 1.15 }, { x: 2.6, y: 10, r: 0.7 }, { x: 6.4, y: 4, r: 0.7 }], WELLS = [{ x: 0.9, y: 6.4 }, { x: 8.1, y: 7.6 }];
export const R = { every: 2.7, hearts: 12, hp: 100, dmg: 20, rate: 0.7, range: 1.35, speed: 1.05, sight: 2.6, homeSight: 3.6, pool: 5, gush: 0.32, armor: 60, late: 150, stop: 240 };
export const ux = (t, x) => (t ? W - x : x), uy = (t, y) => (t ? H - y : y); // a side's own view (its gate at the bottom) <-> the map
export const rowY = (i) => GATE[0].y - ((GATE[0].y - GATE[1].y) * i) / K;
export function shape(xs, t = 0) { // keep a stream inside the map, off the rocks, and tied to both gates
  return xs.map((x, i) => { const y = rowY(i), e = Math.min(i, K - i), room = 0.45 + e * 1.35; x = clamp(x, Math.max(0.5, 4.5 - room), Math.min(W - 0.5, 4.5 + room)); for (const r of ROCKS) { const rx = ux(t, r.x), ry = uy(t, r.y), d = Math.abs(ry - y), R2 = r.r + 0.42; if (d < R2) { const w = Math.sqrt(R2 * R2 - d * d); if (Math.abs(x - rx) < w) x = x < rx || (x === rx && rx > 4.5) ? rx - w : rx + w; } } return clamp(x, 0.4, W - 0.4); });
}
export const straight = (x, t = 0) => shape(Array.from({ length: K + 1 }, () => x), t);
export const bend = (xs, y, x, t = 0) => { const c = ((GATE[0].y - y) / (GATE[0].y - GATE[1].y)) * K; return shape(xs.map((v, i) => { const d = Math.abs(i - c) / 6.5, k = d >= 1 ? 0 : (1 - d * d) * (1 - d * d); return v + (x - v) * k; }), t); }; // pull the stream sideways at one height
export class Sim {
  constructor(seed = 1) {
    this.r = new Rng(seed); this.t = 0; this.over = null; this.ev = []; this.last = []; this.id = 1; this.U = []; this.hp = [R.hearts, R.hearts]; this.hit = [-9, -9];
    this.S = [0, 1].map((t) => [0, 1].map((i) => ({ xs: straight(i ? 7.2 : 1.8, t), type: TYPES[(i * 2 + (seed & 1)) % 3], dam: false, pool: [], next: i * 0.5, out: 0 }))); this.eyes();
  }
  at(t, s, p) { const i = clamp(Math.floor(p), 0, K - 1), f = p - i, xs = this.S[t][s].xs; return [ux(t, xs[i] + (xs[i + 1] - xs[i]) * f), uy(t, rowY(p))]; } // point p along a stream, on the map
  alive(t) { return this.U.filter((u) => u.team === t && u.hp > 0); }
  cmd(t, c) {
    if (this.over) return false; const [op, i, a] = c, s = this.S[t][i]; if (!s) return false;
    if (op === 'bend') { if (!Array.isArray(a) || a.length !== K + 1) return false; const xs = a.map((v) => num(v, 0, W)); if (xs.includes(null)) return false; s.xs = shape(xs, t); this.ev.push({ k: 'bend', team: t }); return true; }
    if (op === 'type') { if (!TYPES.includes(a)) return false; s.type = a; return true; }
    if (op === 'dam') { s.dam = !!a; this.ev.push({ k: s.dam ? 'dam' : 'free', team: t, n: s.pool.length }); return true; }
    return false;
  }
  eyes() { this.E = [0, 1].map((t) => [...this.alive(t).map((u) => [u.x, u.y, R.sight]), [GATE[t].x, GATE[t].y, R.homeSight]]); for (const u of this.U) { const o = 1 - u.team; u.seen = this.lit(o, u.x, u.y); } }
  lit(t, x, y) { return this.E[t].some((e) => hyp(e[0] - x, e[1] - y) < e[2]); }
  spawn(t, i, type) { const [x, y] = this.at(t, i, 0.2), u = { id: this.id++, team: t, s: i, type, p: 0.2, x: x + (i ? 0.25 : -0.25) * (t ? -1 : 1), y, hp: R.hp, armor: 0, cd: 0.3, foe: null, hurt: -9, shot: -9, seen: false }; this.U.push(u); }
  step(dt) {
    if (this.over) return; this.t += dt;
    for (const t of [0, 1]) for (const i of [0, 1]) { const s = this.S[t][i]; // both sides always get the same number of units
      if (s.pool.length < R.pool) { s.next += dt / R.every; if (s.next >= 1) { s.next -= 1; s.pool.push(s.type); this.ev.push({ k: 'born', team: t, i }); } } else s.next = 0;
      s.out -= dt; if (!s.dam && s.pool.length && s.out <= 0) { this.spawn(t, i, s.pool.shift()); s.out = R.gush; } }
    this.flip = !this.flip; const L = this.flip ? [...this.U].reverse() : [...this.U];
    for (const u of L) { if (u.hp <= 0) continue; u.cd -= dt; let e = null, bd = R.range; for (const q of L) if (q.team !== u.team && q.hp > 0) { const d = hyp(q.x - u.x, q.y - u.y) - (q.id === u.foe ? 0.25 : 0) - (mult(u.type, q.type) - 1) * 0.3; if (d < bd) { bd = d; e = q; } }
      u.foe = e ? e.id : null; if (e) { if (u.cd <= 0) { u.cd = R.rate * (0.95 + this.r.next() * 0.1); u.shot = this.t; const m = mult(u.type, e.type); let d = R.dmg * m; this.ev.push({ k: 'shot', u, e, m }); const a = Math.min(e.armor, d); e.armor -= a; d -= a; e.hp -= d; e.hurt = this.t; if (e.hp <= 0) this.ev.push({ k: 'die', u: e, by: u }); } continue; }
      const [x, y] = this.at(u.team, u.s, u.p), d = hyp(x - u.x, y - u.y), sp = R.speed * dt; if (d < 0.45 && u.p < K) { const [ax, ay] = this.at(u.team, u.s, Math.min(K, u.p + 1)), l = hyp(ax - x, ay - y) || 0.5; u.p = Math.min(K, u.p + sp / l); }
      if (d > 0.02) { const k = Math.min(1, (sp * 1.12) / d); u.x += (x - u.x) * k; u.y += (y - u.y) * k; }
      for (const w of WELLS) if (!u.well && hyp(u.x - w.x, u.y - w.y) < 0.75) { u.well = true; u.armor = R.armor; this.ev.push({ k: 'armor', u }); }
      const G = GATE[1 - u.team]; if (hyp(u.x - G.x, u.y - G.y) < 0.75) { u.hp = 0; u.home = true; const o = 1 - u.team; this.hp[o]--; this.hit[o] = this.t; this.ev.push({ k: 'gate', team: o, u }); if (this.hp[o] <= 0) { this.over = { w: u.team }; this.ev.push({ k: 'over', w: u.team }); return; } }
    }
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.hp <= 0 || b.hp <= 0) continue; const dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy) || 0.01; if (d < 0.62) { const k = (0.62 - d) * 0.5 * Math.min(1, dt * 7), sx = d < 0.03 ? 1 : dx / d; a.x -= sx * k; b.x += sx * k; a.y -= (dy / d) * k; b.y += (dy / d) * k; } }
    for (const u of L) for (const r of ROCKS) { const d = hyp(u.x - r.x, u.y - r.y); if (d < r.r + 0.25 && d > 0.01) { u.x = r.x + ((u.x - r.x) / d) * (r.r + 0.25); u.y = r.y + ((u.y - r.y) / d) * (r.r + 0.25); } }
    this.U = this.U.filter((u) => u.hp > 0); this.eyes();
    if (this.t >= R.late && this.hp[0] !== this.hp[1]) { this.over = { w: this.hp[0] > this.hp[1] ? 0 : 1 }; this.ev.push({ k: 'over', w: this.over.w }); } else if (this.t >= R.stop) { this.over = { w: -1 }; this.ev.push({ k: 'over', w: -1 }); }
  }
  movers() { return this.U; }
  nums() { return [this.t, this.r.s, ...this.hp, ...this.U.flatMap((u) => [u.id, u.x, u.y, u.hp])]; }
}
// The computer only knows the enemies it has seen in the last few seconds.
export class Bot {
  constructor(sim, team, skill = 1, seed = 1) { this.g = sim; this.team = team; this.k = skill; this.r = new Rng(seed); this.every = [3.8, 2.6, 1.4][skill]; this.wait = 2 + this.r.next(); this.seen = new Map(); this.shape = [1.8, 7.2]; this.plan = 0; }
  step(dt) {
    const g = this.g, me = this.team; if (g.over) return; for (const u of g.U) if (u.team !== me && u.seen) this.seen.set(u.id, { x: ux(me, u.x), y: uy(me, u.y), type: u.type, t: g.t });
    if (this.rel && g.t > this.rel) { this.rel = 0; for (const i of [0, 1]) if (g.S[me][i].dam) g.cmd(me, ['dam', i, 0]); }
    if ((this.wait -= dt) > 0) return; this.wait = this.every * (0.7 + 0.6 * this.r.next()); for (const [i, m] of this.seen) if (g.t - m.t > 7) this.seen.delete(i);
    const S = g.S[me], M = [...this.seen.values()], close = M.filter((m) => m.y > 9 && g.t - m.t < 1.5).length;
    for (const i of [0, 1]) { // colour each stream against what it is meeting
      const c = { fire: 0, leaf: 0, water: 0 }; for (const m of M) { const row = clamp(Math.round(((GATE[0].y - m.y) / 12.2) * K), 0, K); c[m.type] += Math.max(0, 1.6 - Math.abs(m.x - S[i].xs[row]) / 2.5) * (1 - (g.t - m.t) / 9); }
      const top = TYPES.reduce((a, b) => (c[b] > c[a] ? b : a)); if (c[top] > 0.6 && this.r.next() < [0.6, 0.85, 1][this.k]) { if (S[i].type !== LOSES[top]) g.cmd(me, ['type', i, LOSES[top]]); } else if (this.r.next() < 0.15) g.cmd(me, ['type', i, TYPES[(this.r.next() * 3) | 0]]); }
    if (close >= 2) { for (const i of [0, 1]) if (S[i].dam) g.cmd(me, ['dam', i, 0]); this.rel = 0; }
    if (this.r.next() < (this.k ? 0.45 : 0.2)) { // move the streams: apart, or both down one side, away from where the enemy is thick
      const load = [1.5, 4.5, 7.5].map((x) => M.filter((m) => Math.abs(m.x - x) < 1.6).length + this.r.next() * 1.5), gap = load.indexOf(Math.min(...load)), q = this.r.next(), aim = q < 0.4 ? [1.2, 7.8] : gap === 0 ? [1, 2.2] : gap === 2 ? [6.8, 8] : [3, 6]; if (close > 0) { aim[0] = 3; aim[1] = 6; }
      for (const i of [0, 1]) if (Math.abs(aim[i] - this.shape[i]) > 0.8) { this.shape[i] = aim[i]; g.cmd(me, ['bend', i, straight(aim[i], me)]); } }
    if (this.k > 0 && !this.rel && close === 0 && g.t > 12 && this.r.next() < (this.k > 1 ? 0.22 : 0.14)) { this.rel = g.t + 5 + this.r.next() * 4; for (const i of [0, 1]) g.cmd(me, ['dam', i, 1]); }
  }
}
