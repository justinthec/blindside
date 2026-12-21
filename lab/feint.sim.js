// FEINT: everyone sees armies marching, nobody sees how big they are. Rules only; no drawing.
import { hyp, Rng } from './det.js';
export const W = 9, H = 14;
export const R = { grow: 0.85, more: 0.05, full: 30, speed: 1.0, tick: 0.12, late: 180, stop: 240, start: 10, wild: 3 };
// post 0 is the bottom home, post 1 the top home. Every map is the same turned half round
export const MAPS = [
  { posts: [[4.5, 12.7], [4.5, 1.3], [1.6, 10.7], [7.4, 3.3], [7.4, 10.7], [1.6, 3.3], [1.2, 7], [7.8, 7], [4.5, 8.6], [4.5, 5.4]],
    roads: [[0, 2], [0, 4], [0, 8], [2, 6], [2, 8], [4, 8], [4, 7], [8, 9], [6, 5], [7, 3], [9, 5], [9, 3], [1, 3], [1, 5], [1, 9], [6, 8], [7, 9]] },
  { posts: [[4.5, 12.7], [4.5, 1.3], [1.8, 11], [7.2, 3], [7.4, 10], [1.6, 4], [1.2, 7.7], [7.8, 6.3], [4.5, 7]],
    roads: [[0, 2], [0, 4], [2, 6], [2, 8], [4, 8], [4, 7], [6, 5], [7, 3], [8, 5], [8, 3], [1, 3], [1, 5]] },
];
export class Sim {
  constructor(seed = 1) {
    this.r = new Rng(seed); const M = MAPS[(this.r.next() * MAPS.length) | 0]; this.roads = M.roads; this.t = 0; this.over = null; this.ev = []; this.last = []; this.id = 1; this.cols = []; this.acc = [0, 0]; this.turnOf = [0, 0];
    this.posts = M.posts.map(([x, y], i) => ({ i, x, y, own: i < 2 ? i : -1, n: i < 2 ? R.start : R.wild, home: i < 2 ? i : -1, tick: 0, free: 0, hit: -9 }));
    this.near = M.posts.map((_, i) => M.roads.filter((r) => r.includes(i)).map((r) => (r[0] === i ? r[1] : r[0])));
  }
  twin(i) { const j = i ^ 1; return j < this.posts.length ? j : i; } // the same post seen from the other side
  held(t) { return this.posts.filter((p) => p.own === t).length; }
  total(t) { return this.posts.reduce((n, p) => n + (p.own === t ? p.n : 0), 0) + this.cols.reduce((n, c) => n + (c.team === t ? c.n : 0), 0); }
  sees(t, p) { return p.own !== 1 - t || this.over || this.near[p.i].some((j) => this.posts[j].own === t) || this.cols.some((c) => c.team === t && c.siege && c.to === p.i); } // can side t read this post's number?
  route(t, a, b) { // roads to take, preferring your own posts
    const D = this.posts.map(() => 1e9), via = this.posts.map(() => -1), done = new Set(); D[a] = 0;
    for (;;) { let k = -1; for (let i = 0; i < D.length; i++) if (!done.has(i) && D[i] < 1e9 && (k < 0 || D[i] < D[k])) k = i; if (k < 0) return null; if (k === b) break; done.add(k);
      for (const j of this.near[k]) { const p = this.posts[k], q = this.posts[j], d = D[k] + hyp(p.x - q.x, p.y - q.y) + (j !== b && q.own !== t ? 30 : 0); if (d < D[j]) { D[j] = d; via[j] = k; } } }
    const out = [b]; while (out[0] !== a) out.unshift(via[out[0]]); return out;
  }
  cmd(t, c) {
    if (this.over) return false; const [op, a, b, amt] = c;
    if (op === 'send') {
      const p = this.posts[a], q = this.posts[b]; if (!p || !q || p === q || p.own !== t || p.n < 1) return false; const path = this.route(t, a, b); if (!path) return false;
      const n = amt === 0 ? 1 : amt === 1 ? Math.max(1, Math.ceil(p.n / 2)) : p.n; p.n -= n;
      const col = { id: this.id++, team: t, n, sent: n, from: a, to: path[1], path: path.slice(2), d: 0.55, x: p.x, y: p.y, siege: false, foe: null, tick: 0, born: this.t }; this.place(col); this.cols.push(col); this.ev.push({ k: 'send', c: col }); return true;
    }
    if (op === 'turn') { const col = this.cols.find((q) => q.id === a && q.team === t && !q.back); if (!col) return false; const L = this.len(col); [col.from, col.to] = [col.to, col.from]; col.d = L - col.d; col.path = []; col.siege = false; col.foe = null; col.back = true; this.place(col); this.ev.push({ k: 'turn', c: col }); return true; }
    return false;
  }
  len(c) { const p = this.posts[c.from], q = this.posts[c.to]; return hyp(p.x - q.x, p.y - q.y); }
  place(c) { const p = this.posts[c.from], q = this.posts[c.to], k = c.d / this.len(c); c.x = p.x + (q.x - p.x) * k; c.y = p.y + (q.y - p.y) * k; }
  take(p, t, n) { const was = p.own; p.own = t; p.n = n; p.free = 0; this.ev.push({ k: 'take', p, team: t, was }); if (p.home >= 0 && p.home !== t) { this.over = { w: t }; this.ev.push({ k: 'over', w: t }); } }
  step(dt) {
    if (this.over) return; this.t += dt; const besieged = new Set(this.cols.filter((c) => c.siege).map((c) => c.to));
    for (const t of [0, 1]) { // each side trains the same number of soldiers, shared out over its posts, so a side with few posts is strong in each
      this.acc[t] += R.grow * (1 + R.more * (this.held(t) - 1)) * dt; if (this.acc[t] < 1) continue; this.acc[t] -= 1;
      for (let k = 0, n = this.posts.length; k < n; k++) { this.turnOf[t] = (this.turnOf[t] + 1) % n; const p = this.posts[t ? this.twin(this.turnOf[t]) : this.turnOf[t]]; if (p.own === t && p.n < R.full && !besieged.has(p.i)) { p.n++; p.grew = this.t; break; } }
    }
    for (const c of this.cols) { c.foe = null; }
    for (let i = 0; i < this.cols.length; i++) for (let j = i + 1; j < this.cols.length; j++) { // opposing armies meeting on a road
      const a = this.cols[i], b = this.cols[j]; if (a.team === b.team || a.n < 1 || b.n < 1) continue; const same = a.from === b.from && a.to === b.to, opp = a.from === b.to && a.to === b.from; if (!same && !opp) continue;
      const da = a.d, db = opp ? this.len(b) - b.d : b.d; if (Math.abs(da - db) < 0.5 || (opp && da > db && da - db < 1)) { a.foe = b.id; b.foe = a.id; if (!a.met || !b.met) { a.met = b.met = true; this.ev.push({ k: 'clash', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); } a.tick += dt / 2; b.tick = a.tick; if (a.tick >= R.tick / 2) { a.tick = b.tick = 0; a.n--; b.n--; this.ev.push({ k: 'cut', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); } }
    }
    this.flip = !this.flip; for (const c of this.flip ? [...this.cols].reverse() : this.cols) { // every other step the other way round, so nobody always goes first
      if (c.n < 1 || c.foe) continue; const L = this.len(c), q = this.posts[c.to];
      const ahead = this.cols.find((e) => e !== c && e.team === c.team && e.n > 0 && e.from === c.from && e.to === c.to && (e.foe || e.siege) && e.d >= c.d && e.d - c.d < 0.45); if (ahead) { ahead.n += c.n; c.n = 0; c.merged = true; continue; }
      if (!c.siege) { c.d = Math.min(L, c.d + R.speed * dt); this.place(c); }
      if (q.own === c.team) { c.siege = false; if (c.d >= L - 0.05) { if (c.path.length) { c.from = c.to; c.to = c.path.shift(); c.d = 0; } else { q.n += c.n; c.n = 0; c.merged = true; this.ev.push({ k: 'join', p: q, team: c.team }); } } continue; }
      if (c.d >= L - 0.85) { // at the walls. Each defender holds off slightly more than one attacker
        if (!c.siege) { c.siege = true; c.tick = 0; } c.tick += dt; if (c.tick < R.tick) continue; c.tick = 0; q.hit = this.t;
        if (q.n < 1) { this.take(q, c.team, c.n); c.n = 0; c.merged = true; if (this.over) return; continue; }
        c.n--; if (q.own >= 0 && ++q.free % 6 === 0) { /* the walls saved one */ } else q.n--; this.ev.push({ k: 'cut', x: c.x, y: c.y });
        if (q.n < 1 && c.n > 0) { this.take(q, c.team, c.n); c.n = 0; c.merged = true; if (this.over) return; }
      }
    }
    for (const c of this.cols) if (c.n < 1 && !c.merged) this.ev.push({ k: 'dead', c });
    this.cols = this.cols.filter((c) => c.n > 0);
    if (this.t >= R.late) { const a = this.held(0), b = this.held(1); let w = a > b ? 0 : b > a ? 1 : -1; if (w < 0 && this.t >= R.stop) { const p = this.total(0), q = this.total(1); w = p > q ? 0 : q > p ? 1 : 2; } if (w >= 0) { this.over = { w: w === 2 ? -1 : w }; this.ev.push({ k: 'over', w: this.over.w }); } }
  }
  movers() { return this.cols; }
  nums() { return [this.t, this.r.s, ...this.posts.flatMap((p) => [p.own, p.n]), ...this.cols.flatMap((c) => [c.id, c.n, c.x, c.y])]; }
}

// The computer sees only what a player sees: it guesses the size of posts it can't read and of every army on the road.
export class Bot {
  constructor(sim, team, skill = 1, seed = 1) { this.o = { home: 6, wild: 1.6, foe: 1.4, base: 3, pad: 3, safe: 0.6, ...(skill > 1 ? { pad: 1, foe: 2.5, wild: 1 } : {}) }; this.g = sim; this.team = team; this.r = new Rng(seed); this.k = skill; this.every = [2.6, 1.3, 0.7][skill]; this.wait = 1 + this.r.next(); this.est = new Map(); this.guess = new Map(); }
  step(dt) {
    const g = this.g, me = this.team; if (g.over) return;
    for (const p of g.posts) if (p.own === 1 - me) { if (g.sees(me, p)) this.est.set(p.i, p.n); else this.est.set(p.i, Math.min(R.full, (this.est.get(p.i) ?? 6) + (dt * R.grow) / Math.max(1, g.held(1 - me)))); } else if (p.own < 0) this.est.set(p.i, p.n);
    for (const e of g.last) if (e.k === 'send' && e.c.team !== me) { const p = g.posts[e.c.from], known = g.near[p.i].some((j) => g.posts[j].own === me); this.guess.set(e.c.id, known && this.k > 0 ? e.c.sent : (this.est.get(p.i) ?? 6) * (0.4 + 0.5 * this.r.next())); if (!known) this.est.set(p.i, (this.est.get(p.i) ?? 6) * 0.5); }
    if ((this.wait -= dt) > 0) return; this.wait = this.every * (0.7 + 0.6 * this.r.next());
    const mine = g.posts.filter((p) => p.own === me), foes = g.cols.filter((c) => c.team !== me), size = (c) => (c.foe || c.siege ? c.n : this.guess.get(c.id) ?? 5);
    const danger = (p) => foes.filter((c) => c.to === p.i).reduce((n, c) => n + size(c), 0), help = (p) => g.cols.filter((c) => c.team === me && c.to === p.i && !c.siege).reduce((n, c) => n + c.n, 0);
    if (this.k > 0) for (const c of g.cols) if (c.team === me && !c.back && !c.siege && !c.foe && c.n > 2) { const q = g.posts[c.to]; if (q.own === 1 - me && g.sees(me, q) && q.n * 1.2 > c.n + 2 && c.sent > 1) return void g.cmd(me, ['turn', c.id]); } // walked into something bigger: call it off
    // 1. defend
    for (const p of [...mine].sort((a, b) => (b.home >= 0) - (a.home >= 0))) { const d = danger(p); if (d < 1) continue; const need = d - p.n * 1.15 - help(p); if (need > 0) { const h = g.near[p.i].map((j) => g.posts[j]).filter((q) => q.own === me && q.n > 2 && danger(q) < q.n * 0.5).sort((a, b) => b.n - a.n)[0]; if (h) return void g.cmd(me, ['send', h.i, p.i, h.n * 0.5 >= need ? 1 : 2]); } }
    // 2. attack the best target within reach, together from every neighbour that can spare soldiers
    let best = null; for (const q of g.posts) { if (q.own === me) continue; const src = g.near[q.i].map((j) => g.posts[j]).filter((p) => p.own === me && p.n > 1 && danger(p) < p.n * this.o.safe); if (!src.length) continue;
      const already = g.cols.filter((c) => c.team === me && c.to === q.i).reduce((n, c) => n + c.n, 0), have = src.reduce((n, p) => n + (p.home >= 0 ? Math.ceil(p.n / 2) : p.n), 0) + already, need = (this.est.get(q.i) ?? 5) * (q.own < 0 ? 1 : 1.25) + (q.own < 0 ? 1 : this.o.pad) + (this.k === 0 ? 4 * this.r.next() : 0);
      if (already > need) continue; const v = ((q.home >= 0 ? this.o.home : q.own < 0 ? this.o.wild : this.o.foe) * (have > need ? 1 : 0)) / (this.o.base + need) * (0.8 + 0.4 * this.r.next()); if (v > 0 && (!best || v > best.v)) best = { v, q, src, need: need - already }; }
    if (best && (this.k > 0 || this.r.next() < 0.7)) { let need = best.need; for (const p of best.src.sort((a, b) => b.n - a.n)) { if (need <= 0) break; const half = Math.ceil(p.n / 2), amt = p.home >= 0 || half >= need ? 1 : 2; need -= amt === 1 ? half : p.n; g.cmd(me, ['send', p.i, best.q.i, amt]); } return; }
    // 3. move soldiers from quiet posts to the front
    const front = (p) => g.near[p.i].some((j) => g.posts[j].own !== me); const idle = mine.filter((p) => !front(p) && p.n >= (p.home >= 0 ? 8 : 3)).sort((a, b) => b.n - a.n)[0];
    if (idle) { const to = mine.filter(front).sort((a, b) => hyp(a.x - idle.x, a.y - idle.y) - hyp(b.x - idle.x, b.y - idle.y) + (this.r.next() - 0.5) * 2)[0]; if (to) return void g.cmd(me, ['send', idle.i, to.i, idle.home >= 0 ? 1 : 2]); }
    // 4. bluff: a lone soldier looks just like an army
    if (this.k > 0 && this.r.next() < 0.18) { const p = mine.filter((q) => q.n > 3 && front(q))[0]; if (p) { const t = g.near[p.i].filter((j) => g.posts[j].own === 1 - me); if (t.length) g.cmd(me, ['send', p.i, t[(this.r.next() * t.length) | 0], 0]); } }
  }
}
