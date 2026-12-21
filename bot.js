// The computer player. It only uses what its own side can see or remembers seeing: g.units with seen[team], and g.mem[team].
import { W, H, TYPES, LOSES, BASES, TOWERS, pathLen, mult, solid } from './sim.js';
const hyp = Math.hypot, clampT = (v, m) => Math.max(0, Math.min(m - 1, Math.floor(v)));
export class Bot {
  constructor(g, team, skill = 1, o = {}) {
    this.g = g; this.team = team; this.o = { every: [2, 0.9, 0.5][skill], mass: [2, 4, 5][skill], split: skill > 0, flank: 0, retreat: skill > 0, timing: skill > 1, mend: skill > 1, guard: [0, 1, 3][skill], counter: [0.35, 0.75, 1][skill], scout: skill > 0, towers: true, idle: 0, style: null, ...o };
    this.t = this.o.every * g.rnd(); this.job = new Map(); this.saw = []; this.phase = 'gather'; this.pT = 0; this.pick();
  }
  pick() { const g = this.g; this.route = Math.floor(g.rnd() * 3); this.two = this.o.split && g.rnd() < 0.5; this.mass = this.o.mass + (g.rnd() < 0.5 ? 1 : 0); }
  y(v) { return this.team ? v : H - v; } // distance from my own back edge -> map y
  go(us, x, y, key, am = true) { us = us.filter((u) => u.hp > 0 && this.job.get(u.id) !== key); if (!us.length) return; this.g.order(us, x, y, false, am); for (const u of us) this.job.set(u.id, key); }
  via(r) { return { x: [0.8, 4.5, W - 0.8][r], y: H / 2 + (this.team ? -0.5 : 0.5) }; } // just short of the middle, the same for both sides // just short of the middle, the same for both sides
  step(dt) {
    const g = this.g, o = this.o; if (g.over || g.t < o.idle) return; this.t -= dt; this.pT += dt; if (this.t > 0) return; this.t = o.every * (0.8 + g.rnd() * 0.4);
    const me = g.alive(this.team), foes = g.units.filter((u) => u.hp > 0 && u.team !== this.team && u.seen[this.team]), mem = g.mem[this.team], B = g.base[this.team], E = g.base[1 - this.team];
    if (g.types) this.build(foes, mem, me, B);
    const near = foes.filter((e) => hyp(e.x - B.x, e.y - B.y) < 5), used = new Set();
    if (near.length) { // defend with enough, not with everything
      const c = { x: near.reduce((n, e) => n + e.x, 0) / near.length, y: near.reduce((n, e) => n + e.y, 0) / near.length }, L = [...me].sort((a, b) => hyp(a.x - c.x, a.y - c.y) - hyp(b.x - c.x, b.y - c.y)).filter((u) => hyp(u.x - B.x, u.y - B.y) < 7.5).slice(0, near.length + o.guard);
      L.forEach((u, i) => { used.add(u); if (u.foe) return; const e = near.reduce((a, b) => (hyp(u.x - b.x, u.y - b.y) - mult(u.type, b.type) < hyp(u.x - a.x, u.y - a.y) - mult(u.type, a.type) ? b : a)); this.fight(u, e, i); });
    }
    const them = g.alive(1 - this.team).length; // both sides can see how many mechs the other has, just not where
    if (o.mend) for (const u of me) if (!used.has(u) && u.hp < 40 && !u.foe && !u.atB && hyp(u.x - E.x, u.y - E.y) > 3) { used.add(u); if (this.wave) this.wave.delete(u.id); this.go([u], B.x, this.y(3), 'mend', false); }
    let free = me.filter((u) => !used.has(u));
    if (o.towers && this.phase === 'gather') for (const w of TOWERS.map((q, i) => g.towers[i])) { if (w.own === this.team || !free.length) continue; if (o.scout === false && w.own >= 0) continue; const held = me.some((u) => this.job.get(u.id) === 'tw' + w.x); if (held) { free = free.filter((u) => this.job.get(u.id) !== 'tw' + w.x); continue; } if (free.length < 3) break; const u = free.reduce((a, b) => (pathLen(b.x, b.y, clampT(w.x, W), clampT(w.y, H)) < pathLen(a.x, a.y, clampT(w.x, W), clampT(w.y, H)) ? b : a)); this.go([u], w.x, w.y, 'tw' + w.x); free = free.filter((q) => q !== u); }
    if (this.phase === 'gather') {
      const home = { x: 4.5, y: this.y(3.6) }; this.go(free.filter((u) => !u.foe), home.x, home.y, 'home' + Math.floor(this.pT / 6));
      if (o.hold) return; // a turtle, for tests: never attacks
      const full = me.length >= Math.min(g.R.cap, this.mass) && (!o.timing || me.length >= them), open = o.timing && me.length >= 3 && me.length >= them + 2; if (full || open || this.pT > 26) { this.phase = 'go'; this.pT = 0; this.wave = new Set(me.map((u) => u.id)); this.leg = 0; this.danger(foes, mem); }
      return;
    }
    const wave = me.filter((u) => this.wave.has(u.id) && !used.has(u)); if (!wave.length) { this.phase = 'gather'; this.pT = 0; this.pick(); return; }
    const groups = this.two && wave.length >= 4 ? [wave.filter((u, i) => i % 2), wave.filter((u, i) => !(i % 2))] : [wave];
    groups.forEach((G, gi) => {
      const r = gi ? 2 - (this.route === 1 ? 0 : this.route) : this.route, v = this.via(r), c = { x: G.reduce((n, u) => n + u.x, 0) / G.length, y: G.reduce((n, u) => n + u.y, 0) / G.length }, close = foes.filter((e) => hyp(e.x - c.x, e.y - c.y) < 4);
      const pow = G.reduce((n, u) => n + u.hp, 0) * G.length, foe = close.reduce((n, e) => n + e.hp, 0) * close.length;
      if (o.retreat && close.length && foe > pow * 1.9 && hyp(c.x - E.x, c.y - E.y) > 3) { this.go(G, B.x, this.y(3), 'run' + Math.floor(this.pT / 4), false); for (const u of G) this.wave.delete(u.id); return; }
      // keep going: units fight whatever blocks them. Only step aside to flank something that is already busy
      const hot = close.filter((e) => e.foe && hyp(e.x - c.x, e.y - c.y) < 3.2); for (const u of G) if (hot.length && !u.foe && !u.atB && this.job.get(u.id) !== 'f' && g.rnd() < o.flank * 0.6) this.fight(u, hot[Math.floor(g.rnd() * hot.length)], 0);
      const past = this.team ? c.y > v.y - 0.8 : c.y < v.y + 0.8; if (past) this.leg |= 1 << gi; if (!(this.leg & (1 << gi))) { this.go(G.filter((u) => !u.foe), v.x, v.y, 'via' + gi); return; }
      const spread = Math.max(...G.map((u) => hyp(u.x - c.x, u.y - c.y))); if (spread > 2.2 && this.pT < 16 && hyp(c.x - E.x, c.y - E.y) > 5) return; this.go(G.filter((u) => !u.atB), E.x, E.y, 'base' + Math.floor(this.pT / 6));
    });
  }
  danger(foes, mem) { if (!this.o.retreat) return; const n = [0, 0, 0]; for (const e of [...foes, ...mem]) n[e.x < 3 ? 0 : e.x > 6 ? 2 : 1]++; const m = Math.min(...n), c = [0, 1, 2].filter((i) => n[i] === m); if (n[this.route] > m) this.route = c[Math.floor(this.g.rnd() * c.length)]; } // go where nothing was seen
  fight(u, e, i) { // go straight in, or round the back of something that is already busy
    const g = this.g, busy = e.foe && e.foe !== u.id; let x = e.x, y = e.y; if (busy && g.rnd() < this.o.flank) { x -= Math.cos(e.face) * 1.1; y -= Math.sin(e.face) * 1.1; if (solid(clampT(x, W), clampT(y, H))) { x = e.x; y = e.y; } } g.order([u], x, y); this.job.set(u.id, 'f');
  }
  build(foes, mem, me, B) {
    const g = this.g; for (const e of foes) { const i = this.saw.findIndex((s) => s.id === e.id); if (i >= 0) this.saw.splice(i, 1); this.saw.push({ id: e.id, type: e.type, t: g.t }); } this.saw = this.saw.filter((s) => g.t - s.t < 30);
    if (B.build < 0.75 && this.bt !== undefined) return; const key = g.id; if (this.bt === key) return; this.bt = key; const s = { blade: 0.3, cannon: 0.3, shield: 0.3 }; for (const e of this.saw) s[LOSES[e.type]]++; for (const u of me) s[u.type] -= 0.6;
    B.next = g.rnd() < this.o.counter ? TYPES.reduce((a, b) => (s[b] + g.rnd() * 0.2 > s[a] ? b : a)) : TYPES[Math.floor(g.rnd() * 3)];
  }
}
