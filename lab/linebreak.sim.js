// LINEBREAK: three squads a side. You draw each squad's march with a finger. Hit a line from the side or behind and it breaks. Rules only.
import { hyp, clamp, Rng, turnTo, num } from './det.js';
export const W = 10, H = 15, GOAL = 7;
export const KINDS = { horse: { v: 1.95, turn: 3.2, reach: 0, name: 'Horse' }, bow: { v: 1.0, turn: 2.6, reach: 3.6, name: 'Bows' }, spear: { v: 0.95, turn: 1.9, reach: 0, name: 'Spears' } };
const WIN = { horse: 'bow', bow: 'spear', spear: 'horse' }; // horses run down bows, bows wear out spears, spears stop horses
export const mult = (a, b) => (a === b ? 1 : WIN[a] === b ? 1.8 : 0.55);
export const CAMP = [{ x: 5, y: 13.9 }, { x: 5, y: 1.1 }], ROCKS = [{ x: 3.4, y: 7.9, r: 0.75 }, { x: 6.6, y: 7.1, r: 0.75 }, { x: 0.7, y: 5, r: 0.8 }, { x: 9.3, y: 10, r: 0.8 }], WOODS = [{ x: 1.5, y: 9.6, r: 1.35 }, { x: 8.5, y: 5.4, r: 1.35 }];
export const R = { men: 10, touch: 1.02, dps: 5, front: 0.6, side: 2.2, back: 4, charge: 20, mend: 9, calm: 1.6, kill: 0.075, turnIdle: 0.75, run: 2.3, rest: 5, spot: 1.7, late: 210, stop: 300, bow: 4.2 };
export const inWood = (x, y) => WOODS.some((w) => hyp(x - w.x, y - w.y) < w.r);
const START = [['bow', 5, 12.7], ['spear', 5, 11.2], ['horse', 8, 12.2]];
export class Sim {
  constructor(seed = 1) {
    this.r = new Rng(seed); this.t = 0; this.over = null; this.ev = []; this.last = []; this.score = [0, 0]; this.Q = [];
    for (const t of [0, 1]) START.forEach(([type, x, y], i) => this.Q.push({ id: t * 3 + i + 1, team: t, type, ...KINDS[type], x: t ? W - x : x, y: t ? H - y : y, fx: 0, fy: t ? 1 : -1, path: [], men: R.men, nerve: 100, state: 'ok', pin: null, mom: 0, hurt: -9, side: null, moving: false, seen: true, rest: 0, shootT: -9 }));
    this.see();
  }
  cmd(t, c) {
    if (this.over) return false; const [op, id, pts] = c, q = this.Q.find((s) => s.id === id && s.team === t); if (!q || q.state !== 'ok') return false;
    if (op === 'march') { if (!Array.isArray(pts)) return false; const out = []; for (const p of pts.slice(0, 40)) { const x = Array.isArray(p) && num(p[0], 0.5, W - 0.5), y = Array.isArray(p) && num(p[1], 0.5, H - 0.5); if (typeof x !== 'number' || typeof y !== 'number') return false; let a = x, b = y; for (const r of ROCKS) { const dx = a - r.x, dy = b - r.y, d = hyp(dx, dy) || 0.01, m = r.r + 0.6; if (d < m) { a = r.x + (dx / d) * m; b = r.y + (dy / d) * m; if (a < 0.5 || a > W - 0.5) { a = clamp(a, 0.5, W - 0.5); const h = Math.sqrt(Math.max(0, m * m - (a - r.x) * (a - r.x))); b = r.y + (dy < 0 ? -h : h); } } } out.push([a, b]); } /* no stopping inside a rock */ q.path = out; q.ord = this.t; this.ev.push({ k: 'march', q }); return true; }
    return false;
  }
  see() { for (const q of this.Q) { const w = inWood(q.x, q.y); q.wood = w; q.seen = !w || this.t - q.hurt < 1.2 || this.t - q.shootT < 1.2 || this.Q.some((e) => e.team !== q.team && e.state === 'ok' && hyp(e.x - q.x, e.y - q.y) < R.spot); } }
  hurt(q, by, n, ang) { // nerve goes first, men with it
    q.nerve -= n; q.men = Math.max(1, q.men - n * R.kill); q.hurt = this.t; q.hitFrom = ang; q.by = by.id; if (q.nerve > 0 || q.state !== 'ok') return;
    q.state = 'run'; q.path = []; q.pin = null; q.nerve = 0; this.score[by.team]++; this.ev.push({ k: 'break', q, by }); this.check(by.team);
  }
  check(t) { if (this.score[t] >= GOAL && !this.over) { this.over = { w: t }; this.ev.push({ k: 'over', w: t }); } }
  // where a blow lands on d, coming from a: 0 front, 1 side, 2 back
  face(a, d) { const dx = a.x - d.x, dy = a.y - d.y, l = hyp(dx, dy) || 1, c = (dx * d.fx + dy * d.fy) / l; return c > 0.5 ? 0 : c > -0.45 ? 1 : 2; }
  step(dt) {
    if (this.over) return; this.t += dt; const ok = this.Q.filter((q) => q.state === 'ok'); this.flip = !this.flip; const L = this.flip ? [...ok].reverse() : ok;
    for (const q of this.Q) { if (q.state === 'run') { const c = CAMP[q.team], dx = c.x - q.x, dy = c.y - q.y, d = hyp(dx, dy); q.moving = true; turnTo(q, dx, dy, 8 * dt); if (d < 0.4) { q.state = 'rest'; q.rest = R.rest; } else { q.x += (dx / d) * R.run * dt; q.y += (dy / d) * R.run * dt; } } else if (q.state === 'rest') { q.moving = false; q.rest -= dt; q.men = Math.min(R.men, q.men + (dt * R.men) / R.rest); if (q.rest <= 0) { q.state = 'ok'; q.nerve = 100; q.men = R.men; q.fx = 0; q.fy = q.team ? 1 : -1; q.path = [[clamp(CAMP[q.team].x + (q.id % 3 - 1) * 2 * (q.team ? -1 : 1), 1, 9), CAMP[q.team].y + (q.team ? 1.6 : -1.6)]]; this.ev.push({ k: 'rally', q }); } } }
    // contact: each squad is pinned by an enemy right in front of it
    for (const q of L) { q.pin = null; let bd = 9; for (const e of ok) if (e.team !== q.team) { const d = hyp(e.x - q.x, e.y - q.y); if (d < R.touch + 0.1 && d < bd && this.face(e, q) === 0) { bd = d; q.pin = e; } } }
    for (const q of L) {
      if (q.state !== 'ok') continue; q.moving = false; let v = q.v * (q.wood && q.type === 'horse' ? 0.55 : 1); if (q.nerve < 100 && this.t - q.hurt > R.calm) q.nerve = Math.min(100, q.nerve + R.mend * dt);
      while (q.path.length && hyp(q.path[0][0] - q.x, q.path[0][1] - q.y) < (q.path.length > 1 ? 0.35 : 0.22)) q.path.shift(); if (q.path.length > 1 && hyp(q.path[1][0] - q.x, q.path[1][1] - q.y) < hyp(q.path[1][0] - q.path[0][0], q.path[1][1] - q.path[0][1])) q.path.shift(); /* past it already */
      if (q.path.length) {
        const [tx, ty] = q.path[0], dx = tx - q.x, dy = ty - q.y, d = hyp(dx, dy), into = q.pin && (dx * (q.pin.x - q.x) + dy * (q.pin.y - q.y)) > 0.25 * d; // pushing on into the enemy: stand and fight. Any other way: turn your back and go
        if (!into) { turnTo(q, dx, dy, q.turn * dt); const k = Math.max(0, (q.fx * dx + q.fy * dy) / d); if (k > 0.3) { q.moving = true; q.mom = Math.min(1, q.mom + dt * 0.9); q.x += (dx / d) * Math.min(d, v * k * dt); q.y += (dy / d) * Math.min(d, v * k * dt); } } else { turnTo(q, q.pin.x - q.x, q.pin.y - q.y, q.turn * 0.4 * dt); }
      } else if (q.pin) turnTo(q, q.pin.x - q.x, q.pin.y - q.y, 0.5 * dt); // held from the front: it cannot turn to meet a second attacker
      else { let e = null, bd = 4; for (const s of ok) if (s.team !== q.team && s.seen) { const d = hyp(s.x - q.x, s.y - q.y); if (d < bd) { bd = d; e = s; } } if (e) turnTo(q, e.x - q.x, e.y - q.y, R.turnIdle * dt); }
      if (!q.moving) q.mom = Math.max(0, q.mom - dt * 2.5);
      q.aim = null; if (q.reach && !q.moving && !q.pin) { let e = null, bd = q.reach; for (const s of ok) if (s.team !== q.team && s.state === 'ok' && s.seen) { const dx = s.x - q.x, dy = s.y - q.y, d = hyp(dx, dy); if (d < bd && d > R.touch && (dx * q.fx + dy * q.fy) / d > 0.55) { bd = d; e = s; } } if (e) { q.aim = e.id; q.vol = (q.vol || 0) + dt; if (q.vol > 0.9) { q.vol = 0; q.shootT = this.t; const a = this.face(q, e); this.ev.push({ k: 'volley', q, e }); this.hurt(e, q, R.bow * 0.9 * mult('bow', e.type) * [0.5, 1.3, 1.9][a] * (0.4 + 0.06 * q.men), a); if (this.over) return; } } }
    }
    for (const q of L) if (q.state === 'ok') for (const e of ok) if (e.team !== q.team && e.state === 'ok' && hyp(e.x - q.x, e.y - q.y) < R.touch + 0.08 && this.face(e, q) === 0) {
      const a = this.face(q, e), f = [R.front, R.side, R.back][a], m = mult(q.type, e.type) * (q.type === 'bow' ? 0.6 : 1), key = q.id * 10 + e.id; this.met = this.met || new Map();
      if (this.t - (this.met.get(key) ?? -9) > 2.5 && q.mom > 0.6) { const c = R.charge * m * (q.type === 'horse' ? 1.5 : 0.45) * (a === 0 ? 0.55 : a === 1 ? 1.5 : 2.1) * q.mom; this.ev.push({ k: 'charge', q, e, a, m }); q.mom = 0; this.met.set(key, this.t); this.hurt(e, q, c, a); if (this.over) return; continue; } this.met.set(key, this.t);
      this.hurt(e, q, R.dps * m * f * (0.4 + 0.06 * q.men) * dt * (0.9 + 0.2 * this.r.next()), a); if (this.over) return; break;
    }
    for (let i = 0; i < ok.length; i++) for (let j = i + 1; j < ok.length; j++) { const a = ok[i], b = ok[j]; if (a.state !== 'ok' || b.state !== 'ok') continue; const dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy) || 0.01, m = a.team === b.team ? 1.0 : R.touch - 0.06; if (d < m) { const k = (m - d) * 0.5 * (a.team === b.team ? Math.min(1, dt * 6) : 1), side = a.team === b.team && (a.moving || b.moving) ? 0.6 : 0; a.x -= (dx / d + (side * dy) / d) * k; a.y -= (dy / d - (side * dx) / d) * k; b.x += (dx / d + (side * dy) / d) * k; b.y += (dy / d - (side * dx) / d) * k; } }
    for (const q of ok) { for (const r of ROCKS) /* slide round rocks, never into the gap at the map's edge */ { const dx = q.x - r.x, dy = q.y - r.y, d = hyp(dx, dy) || 0.01, m = r.r + 0.5; if (d < m) { const p = q.path[0], to = p ? (-dy * (p[0] - q.x) + dx * (p[1] - q.y)) / d : 0, edge = (r.x < 2 && q.x < r.x) || (r.x > W - 2 && q.x > r.x), s = (q.moving ? 0.05 : 0) * (edge ? ((r.x < 2) === (dy < 0) ? 1 : -1) : to < -0.12 ? -1 : 1); q.x = r.x + (dx / d) * m - (dy / d) * s; q.y = r.y + (dy / d) * m + (dx / d) * s; } } q.x = clamp(q.x, 0.5, W - 0.5); q.y = clamp(q.y, 0.5, H - 0.5);
      const C = CAMP[1 - q.team]; if (q.state === 'ok' && hyp(q.x - C.x, q.y - C.y) < 0.8) { this.score[q.team]++; this.ev.push({ k: 'raid', q, team: q.team }); q.state = 'run'; q.path = []; this.check(q.team); if (this.over) return; } } // burn their camp: a banner, and the squad heads home
    this.see();
    if (this.t >= R.late && this.score[0] !== this.score[1]) { this.over = { w: this.score[0] > this.score[1] ? 0 : 1 }; this.ev.push({ k: 'over', w: this.over.w }); } else if (this.t >= R.stop) { this.over = { w: -1 }; this.ev.push({ k: 'over', w: -1 }); }
  }
  copy(t) { // what side t can see, to think ahead with: the enemy's orders are not in it, only which way they face
    const g = Object.create(Sim.prototype); Object.assign(g, { r: new Rng(7), t: this.t, over: null, ev: [], last: [], score: [...this.score], met: new Map(this.met || []) });
    g.Q = this.Q.filter((q) => q.team === t || q.seen).map((q) => ({ ...q, pin: null, path: q.team === t ? q.path.map((p) => [...p]) : q.moving ? [[clamp(q.x + q.fx * 2.5, 0.5, W - 0.5), clamp(q.y + q.fy * 2.5, 0.5, H - 0.5)]] : [] })); return g;
  }
  movers() { return this.Q; }
  nums() { return [this.t, this.r.s, ...this.score, ...this.Q.flatMap((q) => [q.x, q.y, q.nerve, q.men])]; }
}
export class Bot {
  constructor(sim, team, skill = 1, seed = 1) { this.set = new Map(); this.o = { flank: 1, pull: 0.5, low: 35, stand: 3.1, guard: 3.4, slack: 1.1, join: 1, look: 70, think: skill > 1 ? 1.2 : 3, haze: skill > 1 ? 10 : 40 }; this.g = sim; this.team = team; this.k = skill; this.r = new Rng(seed); this.wait = 1.2; this.side = this.r.next() < 0.5 ? 1 : -1; this.line = 6.2 + this.r.next(); }
  go(q, pts, tgt) { // round the rocks, one waypoint at a time
    const was = this.set.get(q.id), g = this.g; if (tgt && was && q.path.length && was.id === tgt.id && g.t - was.t < 3.2 && hyp(tgt.x - was.x, tgt.y - was.y) < this.o.slack) return; if (tgt) this.set.set(q.id, { id: tgt.id, x: tgt.x, y: tgt.y, t: g.t }); else this.set.delete(q.id); // see a plan through unless the target has moved off
    this.g.cmd(this.team, ['march', q.id, this.bent(q, pts)]);
  }
  bent(q, pts) {
    const out = []; let x = q.x, y = q.y; for (const [a, b] of pts) { for (const r of ROCKS) { const dx = a - x, dy = b - y, l2 = dx * dx + dy * dy || 1, k = clamp(((r.x - x) * dx + (r.y - y) * dy) / l2, 0, 1), cx = x + dx * k, cy = y + dy * k, d = hyp(cx - r.x, cy - r.y), m = r.r + 0.7; if (k > 0.02 && k < 0.98 && d < m) { let nx = cx - r.x, ny = cy - r.y; const l = hyp(nx, ny); if (l < 0.05) { nx = -dy; ny = dx; } const n = hyp(nx, ny) || 1; let wx = r.x + (nx / n) * m, wy = r.y + (ny / n) * m; if (wx < 0.6 || wx > W - 0.6) { wx = r.x - (nx / n) * m; wy = r.y - (ny / n) * m; } out.push([wx, wy]); } } out.push([a, b]); [x, y] = [a, b]; }
    return out.map(([a, b]) => [clamp(a, 0.5, W - 0.5), clamp(b, 0.5, H - 0.5)]);
  }
  behind(e, s = 1.9) { return [e.x - e.fx * s, e.y - e.fy * s]; }
  step(dt) { return this.k > 0 ? this.ahead(dt) : this.simple(dt); }
  simple(dt) { // Easy: a few rules of thumb
    const g = this.g, t = this.team; if (g.over || (this.wait -= dt) > 0) return; this.wait = 1.4 * (0.75 + this.r.next() * 0.5); const C = CAMP[t], mine = g.Q.filter((q) => q.team === t && q.state === 'ok'), foes = g.Q.filter((q) => q.team !== t && q.state === 'ok' && q.seen), up = t ? 1 : -1, my = (d) => C.y + up * d, D = (a, b) => hyp(a.x - b.x, a.y - b.y);
    const thief = foes.filter((e) => D(e, C) < 5).sort((a, b) => D(a, C) - D(b, C))[0], spear = mine.find((q) => q.type === 'spear'); let sent = false;
    for (const q of mine) {
      if (q.pin && q.nerve < this.o.low && mult(q.type, q.pin.type) < (this.o.pull > 1 ? 9 : 1) && this.r.next() < this.o.pull) { this.go(q, [[clamp(q.x - q.fx * 3, 0.6, 9.4), clamp(q.y - q.fy * 3, 0.6, 14.4)]]); continue; } if (q.pin && q.type !== 'bow') continue;
      const score = (e) => mult(q.type, e.type) * (e.pin ? 1.7 : 1) * (g.face(q, e) + 1.2) * (e.nerve < 50 ? 1.4 : 1) / (1.6 + D(q, e)) * (0.8 + 0.4 * this.r.next()), e = foes.slice().sort((a, b) => score(b) - score(a))[0];
      if (thief && !sent && (q.type !== 'bow' || mine.length < 2) && D(q, thief) < 8) { sent = true; this.go(q, [[thief.x, thief.y]]); continue; }
      if (q.type === 'horse') { const p = foes.find((s) => s.type === 'spear'); if (!foes.length || (D(q, { x: 5, y: my(12.8) }) < 5 && !foes.some((s) => D(s, CAMP[1 - t]) < 3.2))) { this.go(q, [[this.side > 0 ? 9 : 1, my(6.5)], [5, my(12.8)]]); continue; }
        if (!e) continue; const f = g.face(q, e); if (this.o.flank && f < (e.type === 'bow' ? 0 : 2) && !(p && p.pin && f > 0)) { const [bx, by] = this.behind(e, 1.8), s = (q.x - e.x) * -e.fy + (q.y - e.y) * e.fx > 0 ? 1 : -1; this.go(q, [[e.x - e.fy * 2.3 * s, e.y + e.fx * 2.3 * s], [bx, by], [e.x, e.y]], e); } else this.go(q, [[e.x, e.y]], e); continue; } // swing round to their back
      if (q.type === 'bow') { const danger = foes.find((s) => s.type === 'horse' && D(s, q) < this.o.guard); if (danger && spear && D(spear, q) > 1.4) { this.go(q, [[clamp(spear.x + (spear.x - danger.x) * 0.4, 0.6, 9.4), clamp(spear.y - up * 1.5, 0.6, 14.4)]]); continue; } if (q.aim) continue; if (e) { const tgt = foes.slice().sort((a, b) => D(a, q) * (a.type === 'spear' ? 0.6 : 1) - D(b, q) * (b.type === 'spear' ? 0.6 : 1))[0], d = D(q, tgt), k = Math.max(0, d - this.o.stand) / d; if (k > 0) this.go(q, [[q.x + (tgt.x - q.x) * k, q.y + (tgt.y - q.y) * k]], tgt); else this.go(q, [[q.x + (tgt.x - q.x) * 0.12, q.y + (tgt.y - q.y) * 0.12]]); } continue; }
      if (e && this.o.join && e.pin && e.pin !== q && g.face(q, e) === 0) { const s = (q.x - e.x) * -e.fy + (q.y - e.y) * e.fx > 0 ? 1 : -1; this.go(q, [[e.x - e.fy * 1.9 * s, e.y + e.fx * 1.9 * s], [e.x, e.y]], e); continue; } // a friend is holding it: come in from the side
      if (e && (D(q, e) < 4.5)) this.go(q, [[e.x, e.y]], e); else this.go(q, [[5 + this.side * 1.2, my(this.line)]]);
    }
    if (this.r.next() < 0.1) this.side *= -1;
  }
  // Normal and Hard: for one squad at a time, try a handful of marches in its head and keep the one that turns out best a few seconds later
  ahead(dt) {
    const g = this.g, t = this.team; if (g.over || (this.wait -= dt) > 0) return; this.wait = this.o.think;
    const mine = g.Q.filter((q) => q.team === t && q.state === 'ok'), foes = g.Q.filter((q) => q.team !== t && q.state === 'ok' && q.seen); if (!mine.length) return; this.n = ((this.n || 0) + 1) % mine.length; const q = mine[this.n], opts = [null, []], up = t ? 1 : -1, K = CAMP[1 - t];
    for (const e of foes) { opts.push([[e.x, e.y]]); for (const s of [1, -1]) { opts.push([[e.x - e.fy * 1.8 * s, e.y + e.fx * 1.8 * s], [e.x, e.y]]); opts.push([[e.x - e.fy * 2 * s, e.y + e.fx * 2 * s], [e.x - e.fx * 1.7, e.y - e.fy * 1.7], [e.x, e.y]]); } if (q.type === 'bow') { const dx = q.x - e.x, dy = q.y - e.y, d = hyp(dx, dy) || 1; opts.push([[e.x + (dx / d) * 3.5, e.y + (dy / d) * 3.5], [e.x + (dx / d) * 3.2, e.y + (dy / d) * 3.2]]); } }
    for (const a of mine) if (a !== q) opts.push([[a.x, a.y - up * 1.5], [a.x, a.y - up * 1.2]]); opts.push([[q.x, q.y - up * 2.5]], [[5, 7.5]], [[K.x, K.y]]);
    const val = (o) => { const c = g.copy(t), me = c.Q.find((s) => s.id === q.id); if (o) c.cmd(t, ['march', q.id, this.bent(me, o)]); for (let i = 0; i < this.o.look && !c.over; i++) { c.step(1 / 15); c.ev.length = 0; } let v = (c.score[t] - c.score[1 - t]) * 90; for (const s of c.Q) { const k = s.team === t ? 1 : -1; v += k * (s.state === 'ok' ? s.nerve * 0.6 + s.men * 2 : 0); if (s.state === 'ok' && k > 0) v -= hyp(s.x - 5, s.y - 7.5) * 0.8; } if (foes.length) v -= Math.min(...foes.map((e) => hyp(me.x - e.x, me.y - e.y))) * 1.2; const th = c.Q.filter((s) => s.team !== t && s.state === 'ok').reduce((m, s) => Math.min(m, hyp(s.x - CAMP[t].x, s.y - CAMP[t].y)), 9); if (th < 4) v -= (4 - th) * 12; return v; };
    let best = null, bv = val(null) + 4; for (const o of opts.slice(1)) { const v = val(o) + this.r.next() * this.o.haze; if (v > bv) { bv = v; best = o; } } if (best) g.cmd(t, ['march', q.id, this.bent(q, best)]);
  }
}
