// The computer player. It only uses what its own side can see or remembers seeing: g.units with seen[team], g.mem[team], and base.saw.
import { W, H, TYPES, LOSES, BEATS, BR, pathLen, mult } from './sim.js';
const hyp = Math.hypot, clampT = (v, m) => Math.max(0, Math.min(m - 1, Math.floor(v)));
export class Bot {
  constructor(g, team, skill = 1, o = {}) {
    this.g = g; this.team = team; this.K = W / 9; this.N = g.R.cap / 6; // how much bigger than the smallest map: in distance, and in units
    this.o = { every: [2, 0.9, 0.7][skill] * (this.N > 3 ? 1.4 : 1), mass: [2, 4, 4][skill], split: skill === 1, retreat: skill > 0, timing: skill > 1, mend: skill > 1, guard: [0, 1, 3][skill], counter: [0.35, 0.75, 1][skill], scout: skill > 0, towers: true, idle: 0, plan: null, ...o };
    this.t = this.o.every * g.rnd(); this.job = new Map(); this.saw = []; this.phase = 'gather'; this.pT = 0; this.skill = skill; const top = skill && g.towers.find((w) => hyp(w.x - W / 2, w.y - H / 2) < 0.1 && g.high(w)); this.top = top || null; this.pick(); // top: a hill in the middle, worth sitting on
    this.plan = this.o.plan || ['rush', 'boom', 'tech', 'boom'][Math.floor(g.rnd() * (skill ? 4 : 3))]; this.wants = ['long', 'armour', 'swift'][Math.floor(g.rnd() * 3)];
  }
  pick() { const g = this.g; this.route = Math.floor(g.rnd() * 3); if (this.top) this.route = 1; this.two = !this.top && this.o.split && g.rnd() < (this.N > 2 ? 0.75 : 0.5); if (this.o.route !== undefined) this.route = this.o.route === 'side' ? (g.rnd() < 0.5 ? 0 : 2) : this.o.route; if (this.o.two !== undefined) this.two = this.o.two; this.mass = Math.round((this.o.mass + (g.rnd() < 0.5 ? 1 : 0)) * this.N * (g.mode === 2 ? { rush: 0.8, boom: 0.95, tech: 0.8 }[this.plan] ?? 0.8 : 1)); }
  y(v) { return this.team ? v : H - v; } // distance from my own back edge -> map y
  go(us, x, y, key, am = true) { us = us.filter((u) => u.hp > 0 && this.job.get(u.id) !== key); if (!us.length) return; this.g.order(us, x, y, false, am); for (const u of us) this.job.set(u.id, key); }
  via(r) { return { x: [0.09, 0.5, 0.91][r] * W, y: H / 2 + (this.team ? -0.5 : 0.5) }; } // just short of the middle, the same for both sides
  step(dt) {
    const g = this.g, o = this.o, K = this.K, N = this.N; if (g.over || g.t < o.idle) return; this.t -= dt; this.pT += dt; if (this.t > 0) return; this.t = o.every * (0.8 + g.rnd() * 0.4);
    const me = g.alive(this.team), foes = g.units.filter((u) => u.hp > 0 && u.team !== this.team && u.seen[this.team]), mem = g.mem[this.team], B = g.base[this.team], E = g.base[1 - this.team], cap = g.cap(this.team);
    if (g.types) this.build(foes, me, B); const near = foes.filter((e) => hyp(e.x - B.x, e.y - B.y) < 5 * K), used = new Set();
    if (g.mode === 2) this.open(me, near, B); if (g.mode === 3 && g.deal && g.deal.pick[this.team] === null && g.rnd() < 0.4) this.choose();
    if (near.length) { // defend with enough, not with everything
      const c = { x: near.reduce((n, e) => n + e.x, 0) / near.length, y: near.reduce((n, e) => n + e.y, 0) / near.length }, L = [...me].sort((a, b) => hyp(a.x - c.x, a.y - c.y) - hyp(b.x - c.x, b.y - c.y)).filter((u) => hyp(u.x - B.x, u.y - B.y) < 7.5 * K).slice(0, Math.ceil(near.length * (N > 2 ? 1.3 : 1) + o.guard * N));
      for (const u of L) used.add(u); const idle = L.filter((u) => !u.foe);
      if (N > 2) this.go(idle, c.x, c.y, 'def' + Math.floor(g.t / 2)); else idle.forEach((u) => { const e = near.reduce((a, b) => (hyp(u.x - b.x, u.y - b.y) - mult(u.type, b.type) < hyp(u.x - a.x, u.y - a.y) - mult(u.type, a.type) ? b : a)); g.order([u], e.x, e.y); this.job.set(u.id, 'f'); });
    }
    const them = g.mode >= 2 ? foes.length : g.alive(1 - this.team).length; // in the simple modes both sides can see how many units the other has, just not where
    if (o.mend) for (const u of me) if (!used.has(u) && u.hp < u.max * 0.4 && !u.foe && !u.atB && hyp(u.x - E.x, u.y - E.y) > 3 * K) { used.add(u); if (this.wave) this.wave.delete(u.id); this.go([u], B.x, this.y(BR + 2.4), 'mend', false); }
    let free = me.filter((u) => !used.has(u)); const crew = Math.max(1, Math.round(N * 0.8));
    if (o.towers) for (const w of [...g.towers].map((w, i) => ({ w, i, v: (w.k === 'mine' ? 0 : w.k === 'gun' ? 4 : 6) * K + pathLen(B.x + (this.team ? -0.01 : 0.01), this.y(BR + 1.4), clampT(w.x, W), clampT(w.y, H)) })).sort((a, b) => a.v - b.v)) {
      const key = 'tw' + w.i, at = me.filter((u) => this.job.get(u.id) === key); if (w.w.own === this.team) { if (w.w.k === 'mine' || w.w.k === 'gun') free = free.filter((u) => !at.slice(0, Math.ceil(crew / 2)).includes(u)); continue; } if (w.v > 1e8 || (o.scout === false && w.w.own >= 0)) continue;
      if (at.length >= crew) { free = free.filter((u) => !at.includes(u)); continue; } if (this.phase !== 'gather' && w.w.k !== 'mine') continue; if (free.length < 3 * Math.max(1, N * 0.7)) break;
      const f = [...free].filter((u) => !u.foe).sort((a, b) => pathLen(a.x, a.y, clampT(w.w.x, W), clampT(w.w.y, H)) - pathLen(b.x, b.y, clampT(w.w.x, W), clampT(w.w.y, H))).slice(0, crew); this.go(f, w.w.x, w.w.y, key); if (this.wave) for (const u of f) this.wave.delete(u.id); free = free.filter((u) => !f.includes(u)); }
    if (this.phase === 'gather') {
      this.go(free.filter((u) => !u.foe && !String(this.job.get(u.id)).startsWith('tw')), W / 2, this.top && me.length > (g.mode === 2 && this.plan !== 'rush' ? 4 * N : 2) ? this.top.y : this.y(BR + 3.1 * Math.sqrt(K)), 'home' + Math.floor(this.pT / 6)); if (o.hold) return; // a turtle, for tests: never attacks
      const full = me.length >= Math.min(cap, this.mass) && (!o.timing || me.length >= them), open = o.timing && me.length >= 3 * N && me.length >= them + 2 * N; if (full || (open && g.mode < 2) || this.pT > 26 + 6 * K) { this.phase = 'go'; this.pT = 0; this.wave = new Set(me.filter((u) => !String(this.job.get(u.id)).startsWith('tw')).map((u) => u.id)); this.leg = 0; this.danger(foes, mem); }
      return;
    }
    const wave = me.filter((u) => this.wave.has(u.id) && !used.has(u)); if (!wave.length || (N > 2 && wave.length < this.wave.size * 0.2 && !wave.some((u) => u.atB))) { this.phase = 'gather'; this.pT = 0; this.pick(); return; }
    const groups = this.two && wave.length >= 4 ? [wave.filter((u, i) => i % 2), wave.filter((u, i) => !(i % 2))] : [wave];
    groups.forEach((G, gi) => {
      const r = gi ? 2 - (this.route === 1 ? 0 : this.route) : this.route, v = this.via(r), c = { x: G.reduce((n, u) => n + u.x, 0) / G.length, y: G.reduce((n, u) => n + u.y, 0) / G.length }, close = foes.filter((e) => hyp(e.x - c.x, e.y - c.y) < 4 * K);
      const pow = G.reduce((n, u) => n + u.hp, 0) * G.length, foe = close.reduce((n, e) => n + e.hp, 0) * close.length;
      if (o.retreat && close.length && foe > pow * 1.9 && hyp(c.x - E.x, c.y - E.y) > 3 * K) { this.go(G, B.x, this.y(BR + 2.4), 'run' + Math.floor(this.pT / 4), false); for (const u of G) this.wave.delete(u.id); return; }
      const past = this.team ? c.y > v.y - 0.8 * K : c.y < v.y + 0.8 * K; if (past || this.pT > 24 * K) this.leg |= 1 << gi; if (!(this.leg & (1 << gi))) { this.go(G.filter((u) => !u.foe), v.x, v.y, 'via' + gi); return; }
      const spread = Math.max(...G.map((u) => hyp(u.x - c.x, u.y - c.y))); if (spread > 2.2 * K * Math.max(1, Math.sqrt(G.length) / 3) && this.pT < 16 * K && hyp(c.x - E.x, c.y - E.y) > 5 * K) return; this.go(G.filter((u) => !u.atB), E.x, E.y, 'base' + Math.floor(this.pT / 6));
    });
  }
  danger(foes, mem) { if (!this.o.retreat || this.top || this.o.route !== undefined) return; const n = [0, 0, 0]; for (const e of [...foes, ...mem]) n[e.x < W / 3 ? 0 : e.x > (W * 2) / 3 ? 2 : 1]++; const m = Math.min(...n), c = [0, 1, 2].filter((i) => n[i] === m); if (n[this.route] > m) this.route = c[Math.floor(this.g.rnd() * c.length)]; } // go where nothing was seen
  build(foes, me, B) {
    const g = this.g; for (const e of foes) { const i = this.saw.findIndex((s) => s.id === e.id); if (i >= 0) this.saw.splice(i, 1); this.saw.push({ id: e.id, type: e.type, t: g.t }); } this.saw = this.saw.filter((s) => g.t - s.t < 30);
    if (this.o.mix) { const n = (k) => me.filter((u) => u.type === k).length; g.make(this.team, this.o.mix === 'even' ? TYPES.reduce((a, b) => (n(b) < n(a) ? b : a)) : this.o.mix); return; } // for tests
    if (this.lean === undefined) { this.lean = this.o.lean || TYPES[Math.floor(g.rnd() * 3)]; g.make(this.team, this.lean); } // pick a colour and stay with it...
    const key = Math.floor((g.id + g.t / 4) / Math.max(1, this.N)); if (this.bt === key) return; this.bt = key; if (this.saw.length < 2 * Math.max(1, this.N * 0.7)) return;
    const n = { blade: 0, cannon: 0, shield: 0 }; for (const e of this.saw) n[e.type] += 1 - (g.t - e.t) / 40; const all = n.blade + n.cannon + n.shield, v = (k) => (n[BEATS[k]] - n[LOSES[k]]) / all + (k === B.next ? 0.2 + 0.06 * g.heat(this.team) : 0); // ...until what they send makes another one clearly better
    const best = TYPES.reduce((a, b) => (v(b) > v(a) ? b : a)); if (best !== B.next && g.rnd() < this.o.counter) g.make(this.team, best);
  }
  // openings: rush makes only units, boom makes workers first, tech gets an upgrade first. Everybody makes units when attacked
  open(me, near, B) {
    const g = this.g, p0 = this.plan, n = B.workers, T = B.tech.length, want = (f) => { if (B.focus !== f) g.focus2(this.team, f); }, N = this.N, few = me.length < (p0 === 'boom' ? 1.2 : 2) * N, safe = near.length < me.length * 0.7 || this.plan === 'naive'; const p = this.plan;
    if (!safe || (few && p !== 'rush' && g.t > 45)) return want('army'); const saw = B2(g, this.team); if (this.skill > 1 && !this.o.plan && saw && p === 'rush' && saw.workers < 1 && g.t > 45 && me.length >= g.R.cap * 0.6 && !T) return want(this.wants);
    if (p === 'boom' && n < 3) return want('eco'); if (p === 'tech' && T < 1) return want(this.wants); if (me.length >= g.cap(this.team) * 0.85) { const k = ['armour', 'long', 'swift'].find((f) => !B.tech.includes(f)); return want(n < 2 ? 'eco' : k || 'army'); } if (p !== 'rush' && n >= 2 && T < 1 && me.length >= 4 * N) return want(this.wants); want('army');
  }
  choose() { const g = this.g, c = g.deal.cards, like = { raid: 1, boom: 1.1, long: 1.1, armour: 1.2, swift: 0.8, ghost: 1, scope: 0.5, turret: 0.7, medic: 0.9 }; let i = Math.floor(g.rnd() * 3); if (this.o.card) { const k = c.indexOf(this.o.card); if (k >= 0) i = k; } else if (this.skill > 0) i = c.map((k, j) => [j, like[k] * (0.5 + g.rnd())]).sort((a, b) => b[1] - a[1])[0][0]; g.card(this.team, i); }
}
const B2 = (g, t) => g.base[1 - t].saw; // what I last saw of their base
