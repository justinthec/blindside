// JINX: both sides plan in secret, then everyone moves at once. Rules only; no drawing.
import { Rng, TYPES, BEATS } from './det.js';
export const W = 7, H = 9, STEPS = 3, CARRY = 2, GOAL = 3;
export const ROCKS = [[0, 4], [6, 4], [2, 2], [4, 6], [5, 3], [1, 5]]; // the same turned half round
export const rock = (x, y) => x < 0 || y < 0 || x >= W || y >= H || ROCKS.some((r) => r[0] === x && r[1] === y);
export const R = { tick: 0.4, end: 0.35, turns: 30 };
export const homeOf = (t, i) => (t ? { x: 5 - i * 2, y: 0 } : { x: 1 + i * 2, y: H - 1 }); // where piece i of side t starts
// one step for everybody at once. P = pieces, O = the orb { x, y, by }. Returns what happened, or null when nobody moved
export function tick(P, O, ev) {
  const live = P.filter((p) => !p.out), key = (x, y) => y * W + x; let moved = false;
  for (const p of live) { p.ox = p.x; p.oy = p.y; const n = p.path[0]; p.nx = n ? n[0] : p.x; p.ny = n ? n[1] : p.y; p.go = !!n; }
  for (let again = true, k = 0; again && k < 8; k++) { again = false; for (const p of live) if (p.go) { const a = live.find((q) => q !== p && q.team === p.team && q.nx === p.nx && q.ny === p.ny && (!q.go || q.id < p.id)); if (a) { p.go = false; p.nx = p.x; p.ny = p.y; again = true; } } } // a friend is in the way: wait
  const dead = new Set(), pairs = [];
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const a = live[i], b = live[j]; if (a.team === b.team) continue; const meet = a.nx === b.nx && a.ny === b.ny, swap = a.nx === b.x && a.ny === b.y && b.nx === a.x && b.ny === a.y; if (meet || (swap && a.go && b.go)) pairs.push([a, b, swap && !meet]); }
  for (const [a, b] of pairs) { if (BEATS[a.type] === b.type) dead.add(b); else if (BEATS[b.type] === a.type) dead.add(a); else { dead.add(a); dead.add(b); } }
  for (const [a, b, swap] of pairs) ev?.push({ k: a.type === b.type ? 'jinx' : 'beat', a, b, win: BEATS[a.type] === b.type ? a : BEATS[b.type] === a.type ? b : null, x: swap ? (a.x + b.x) / 2 : a.nx, y: swap ? (a.y + b.y) / 2 : a.ny });
  for (const p of live) { if (p.go) { p.x = p.nx; p.y = p.ny; p.path.shift(); moved = true; } }
  for (const p of dead) { p.out = 2; p.path.length = 0; if (O.by === p.id) { O.by = 0; O.x = p.x; O.y = p.y; } }
  if (O.by) { const c = P.find((p) => p.id === O.by); O.x = c.x; O.y = c.y; if (c.y === (c.team ? 0 : H - 1)) return { moved: true, score: c.team }; }
  else { const c = live.find((p) => !p.out && p.x === O.x && p.y === O.y); if (c) { O.by = c.id; ev?.push({ k: 'grab', p: c }); if (c.path.length > CARRY - 1) c.path.length = CARRY - 1; if (c.y === (c.team ? 0 : H - 1)) return { moved: true, score: c.team }; } }
  return { moved: moved || pairs.length > 0, score: -1 };
}
export class Sim {
  constructor(seed = 1, o = {}) { // o.clock: seconds to plan, or 0 for as long as you like
    this.r = new Rng(seed); this.clock = o.clock ?? 0; this.t = 0; this.turn = 0; this.over = null; this.ev = []; this.last = []; this.score = [0, 0]; this.P = [];
    for (const t of [0, 1]) for (let i = 0; i < 3; i++) this.P.push({ id: t * 3 + i + 1, team: t, i, type: TYPES[i], x: 0, y: 0, out: 0, path: [], plan: [] });
    this.reset(); this.begin();
  }
  reset() { for (const p of this.P) { Object.assign(p, homeOf(p.team, p.i)); p.out = 0; p.path = []; p.plan = []; } this.O = { x: 3, y: 4, by: 0 }; }
  begin() { this.phase = 'plan'; this.left = this.clock; this.ready = [false, false]; this.turn++; for (const p of this.P) { p.path = []; p.plan = []; if (p.out > 0 && --p.out === 0) { const h = homeOf(p.team, p.i), free = [0, 1, -1, 2, -2].map((d) => h.x + d).find((x) => !rock(x, h.y) && !this.P.some((q) => q !== p && !q.out && q.x === x && q.y === h.y)); p.x = free ?? h.x; p.y = h.y; this.ev.push({ k: 'back', p }); } } this.ev.push({ k: 'plan' }); }
  reach(p) { return this.O.by === p.id ? CARRY : STEPS; }
  cmd(t, c) {
    if (this.over || this.phase !== 'plan') return false; const [op, a, b] = c;
    if (op === 'plan') {
      const p = this.P.find((q) => q.id === a && q.team === t && !q.out); if (!p || !Array.isArray(b)) return false; let { x, y } = p; const out = [];
      for (const s of b.slice(0, this.reach(p))) { if (!Array.isArray(s) || !Number.isInteger(s[0]) || !Number.isInteger(s[1]) || Math.abs(s[0] - x) + Math.abs(s[1] - y) !== 1 || rock(s[0], s[1])) break; [x, y] = s; out.push([x, y]); } p.plan = out; return true;
    }
    if (op === 'ready') { this.ready[t] = !!a; this.ev.push({ k: 'ready', team: t }); return true; }
    return false;
  }
  step(dt) {
    if (this.over) return; this.t += dt;
    if (this.phase === 'plan') { if (this.clock) this.left -= dt; if ((this.ready[0] && this.ready[1]) || (this.clock && this.left <= 0)) { this.phase = 'go'; this.wait = 0.15; this.n = 0; for (const p of this.P) { p.path = p.plan.map((s) => [...s]); p.plan = []; } this.ev.push({ k: 'go' }); } return; }
    if ((this.wait -= dt) > 0) return;
    if (this.phase === 'go') {
      const r = tick(this.P, this.O, this.ev); this.moveT = this.t; this.wait = R.tick; this.n++;
      if (r.score >= 0) { this.score[r.score]++; this.ev.push({ k: 'score', team: r.score }); if (this.score[r.score] >= GOAL) { this.over = { w: r.score }; this.ev.push({ k: 'over', w: r.score }); return; } this.phase = 'cheer'; this.wait = 1.4; return; }
      if (!r.moved || !this.P.some((p) => p.path.length)) { this.phase = 'end'; this.wait = r.moved ? R.tick + R.end : 0.1; }
      return;
    }
    if (this.phase === 'cheer') this.reset();
    if (this.turn >= R.turns) { const [a, b] = this.score; this.over = { w: a > b ? 0 : b > a ? 1 : -1 }; this.ev.push({ k: 'over', w: this.over.w }); return; }
    this.begin();
  }
  movers() { return []; }
  nums() { return [this.t, this.turn, ...this.score, this.O.x, this.O.y, this.O.by, ...this.P.flatMap((p) => [p.x, p.y, p.out, p.path.length])]; }
}

// distances with rocks in the way
const D = new Map(); export function dist(tx, ty) { const k = ty * W + tx; let f = D.get(k); if (f) return f; f = new Array(W * H).fill(99); f[k] = 0; const q = [[tx, ty]]; for (const [x, y] of q) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = y + dy; if (!rock(a, b) && f[b * W + a] === 99) { f[b * W + a] = f[y * W + x] + 1; q.push([a, b]); } } D.set(k, f); return f; }
const homeRow = (t, x, y) => { let b = 99; for (let i = 0; i < W; i++) b = Math.min(b, dist(i, t ? 0 : H - 1)[y * W + x]); return b; };
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// The computer imagines many plans for itself and for you, plays each pair out, and mixes the plans that hold up best. It never sees your plan.
export class Bot {
  constructor(sim, team, skill = 1, seed = 1) { this.g = sim; this.team = team; this.k = skill; this.r = new Rng(seed); this.turn = 0; this.wait = 0; this.n = [6, 16, 36][skill]; }
  step(dt) { const g = this.g; if (g.over || g.phase !== 'plan') return; if (this.turn !== g.turn) { this.turn = g.turn; this.wait = 0.5; this.done = false; } if (this.done || (this.wait -= dt) > 0) return; this.done = true; const p = this.think(); for (const q of p) g.cmd(this.team, ['plan', q[0], q[1]]); g.cmd(this.team, ['ready', 1]); }
  walk(p, tx, ty, n, slop) { let { x, y } = p; const f = dist(tx, ty), out = []; for (let i = 0; i < n; i++) { const opts = DIRS.map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => !rock(a, b)); const good = opts.filter(([a, b]) => f[b * W + a] < f[y * W + x]); const l = this.r.next() < slop || !good.length ? opts : good; if (!good.length && this.r.next() < 0.7) break; const s = l[(this.r.next() * l.length) | 0]; out.push(s); [x, y] = s; } return out; }
  plan(t) { // one likely plan for side t
    const g = this.g, O = g.O, r = () => this.r.next();
    return g.P.filter((p) => p.team === t && !p.out).map((p) => {
      const n = g.reach(p), q = r(); if (O.by === p.id) { const x = (r() * W) | 0; return [p.id, this.walk(p, x, t ? 0 : H - 1, r() < 0.15 ? 1 : n, 0.12)]; }
      const foes = g.P.filter((e) => e.team !== t && !e.out), prey = foes.filter((e) => BEATS[p.type] === e.type); if (q < 0.1) return [p.id, []];
      if (q < 0.5) { const c = O.by ? g.P.find((e) => e.id === O.by) : null; if (c && c.team !== t) { const d = 1 + ((r() * 3) | 0), y = c.y + (c.team ? -d : d); return [p.id, this.walk(p, Math.max(0, Math.min(W - 1, c.x + ((r() * 3) | 0) - 1)), Math.max(0, Math.min(H - 1, y)), n, 0.1)]; } return [p.id, this.walk(p, O.x, O.y, 1 + ((r() * n) | 0), 0.08)]; }
      if (q < 0.85 && prey.length) { const e = prey[(r() * prey.length) | 0], lead = (r() * 3) | 0; return [p.id, this.walk(p, e.x, Math.max(0, Math.min(H - 1, e.y + (e.team ? lead : -lead))), n, 0.1)]; }
      return [p.id, this.walk(p, (r() * W) | 0, (r() * H) | 0, n, 0.2)];
    });
  }
  value(P, O, score, me) { // how good a position is for side me
    if (score >= 0) return score === me ? 12 : -12; let v = 0;
    for (const p of P) { const s = p.team === me ? 1 : -1; v += p.out ? -1.6 * s : 0; if (!p.out && !O.by) v -= 0.12 * s * dist(O.x, O.y)[p.y * W + p.x]; }
    if (O.by) { const c = P.find((p) => p.id === O.by), s = c.team === me ? 1 : -1, h = homeRow(c.team, c.x, c.y); v += s * (6 - 0.8 * h); for (const e of P) if (e.team !== c.team && !e.out) { const d = dist(c.x, c.y)[e.y * W + e.x], ahead = homeRow(c.team, e.x, e.y) <= h; if (BEATS[e.type] === c.type) v -= s * (d <= 2 ? 2.2 : d <= 4 ? 1 : 0) * (ahead ? 1.4 : 1); else if (e.type === c.type && d <= 2) v -= s * 0.8; } for (const f of P) if (f.team === c.team && f !== c && !f.out && dist(c.x, c.y)[f.y * W + f.x] <= 3) v += s * 0.35; }
    return v;
  }
  play(a, b) { const g = this.g, m = new Map([...a, ...b]), P = g.P.map((p) => ({ id: p.id, team: p.team, type: p.type, x: p.x, y: p.y, out: p.out, path: (m.get(p.id) || []).slice() })), O = { ...g.O }; for (let i = 0; i < 4; i++) { const r = tick(P, O); if (r.score >= 0) return this.value(P, O, r.score, this.team); if (!r.moved) break; } return this.value(P, O, -1, this.team); }
  think() {
    const n = this.n, A = Array.from({ length: n }, () => this.plan(this.team)), B = Array.from({ length: n }, () => this.plan(1 - this.team)), M = A.map((a) => B.map((b) => this.play(a, b)));
    const ra = new Array(n).fill(0), rb = new Array(n).fill(0), sum = new Array(n).fill(0), mix = (r) => { const s = r.reduce((x, v) => x + Math.max(0, v), 0); return s > 0 ? r.map((v) => Math.max(0, v) / s) : r.map(() => 1 / n); };
    for (let it = 0; it < 150; it++) { const pa = mix(ra), pb = mix(rb), ua = M.map((row) => row.reduce((s, v, j) => s + v * pb[j], 0)), ub = B.map((_, j) => M.reduce((s, row, i) => s - row[j] * pa[i], 0)), va = ua.reduce((s, v, i) => s + v * pa[i], 0), vb = ub.reduce((s, v, i) => s + v * pb[i], 0); for (let i = 0; i < n; i++) { ra[i] += ua[i] - va; rb[i] += ub[i] - vb; if (it > 40) sum[i] += pa[i]; } }
    let q = this.r.next() * sum.reduce((s, v) => s + v, 0), i = 0; while (i < n - 1 && (q -= sum[i]) > 0) i++; return A[i];
  }
}
