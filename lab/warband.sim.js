// WARBAND: you steer one captain with your thumb; the band follows and shoots by itself. Camps you hold bombard the enemy fort. Rules only.
import { hyp, clamp, Rng, num } from './det.js';
export const W = 10, H = 15;
export const FORT = [{ x: 5, y: 14 }, { x: 5, y: 1 }], CAMPS = [{ x: 1.7, y: 8.4 }, { x: 5, y: 7.5 }, { x: 8.3, y: 6.6 }];
export const WALLS = [[2.4, 10.6, 1.7, 0.7], [5.9, 3.7, 1.7, 0.7], [6.6, 9.4, 0.7, 1.7], [2.7, 3.9, 0.7, 1.7], [3.2, 6.6, 0.6, 1.1], [6.2, 7.3, 0.6, 1.1]]; // x, y, w, h: the same turned half round
export const R = { fort: 15, every: 3, fly: 1.1, cap: 10, speed: 2.05, follow: 2.5, range: 2.7, rate: 0.85, dmg: 9, hp: 40, chp: 110, shot: 4.2, take: 1.6, camp: 1.15, dead: 5.5, rush: 0.75, rushCd: 7, rushV: 5, bash: 16, late: 100, stop: 240, regen: 12, squad: 3, walls: 3, rally: 3, jam: 0 };
const SPAWN = [1, 1, 1.2, 1.5, 1.9, 2.4, 3, 3.8, 5, 7]; // seconds to the next recruit, by how many you have: the smaller band refills faster
const SLOT = [[0, 0.8], [0.7, 0.45], [-0.7, 0.45], [0.75, -0.4], [-0.75, -0.4], [0, -0.85], [0.75, 1.25], [-0.75, 1.25], [1.4, 0.2], [-1.4, 0.2]];
const HOLD = [[0, -0.35], [-0.42, 0.25], [0.42, 0.25], [0, 0.75], [-0.8, -0.2], [0.8, -0.2]], RING = [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]], TURN = [[1, 0], [0.87, 0.5], [0.5, 0.87], [0, 1], [-0.5, 0.87]];
export const blocked = (x, y, r = 0) => WALLS.some(([a, b, w, h]) => { const dx = x - clamp(x, a, a + w), dy = y - clamp(y, b, b + h); return dx * dx + dy * dy < r * r || (dx === 0 && dy === 0); });
const clear = (a, b) => { const d = hyp(b.x - a.x, b.y - a.y), n = Math.ceil(d / 0.25); for (let i = 1; i < n; i++) if (blocked(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)) return false; return true; };
export class Sim {
  constructor(seed = 1) {
    this.r = new Rng(seed); this.t = 0; this.over = null; this.ev = []; this.last = []; this.id = 1; this.U = []; this.shots = []; this.balls = []; this.fort = [R.fort, R.fort]; this.lost = [0, 0]; this.fhit = [-9, -9]; this.next = [0, 0];
    this.cap = [0, 1].map((t) => this.add(t, true)); this.up = -1; this.camps = CAMPS.map((c) => ({ ...c, own: -1, by: -1, p: 0, gun: 1.5 })); for (const t of [0, 1]) for (let i = 0; i < 5; i++) this.add(t);
    this.ev.length = 0;
  }
  add(t, boss = false) { const f = t ? 1 : -1, a = this.r.next(), u = { id: this.id++, team: t, boss, x: FORT[t].x + (boss ? 0 : (a - 0.5) * 2.4), y: FORT[t].y + f * (boss ? 1.6 : 0.9), hp: boss ? R.chp : R.hp, max: boss ? R.chp : R.hp, cd: this.r.next() * R.rate, sx: 0, sy: 0, fx: 0, fy: f, post: null, rush: 0, bash: 0, hurt: -9, shot: -9, dead: 0, cool: 0 }; if (t === 1 && !boss) u.x = W - u.x; this.U.push(u); this.ev.push({ k: 'join', u }); return u; }
  rally(t) { // a wall of the fort falls: help comes, and the guns pounding it are knocked quiet for a moment
    for (let i = 0; i < R.rally; i++) this.add(t); const C = this.cap[t]; if (!(C.dead > 0)) C.hp = C.max; C.cool = 0; for (const c of this.camps) if (c.own === 1 - t) c.gun = Math.max(c.gun, R.jam); this.ev.push({ k: 'wall', team: t }); }
  band(t) { return this.U.filter((u) => u.team === t && !u.boss && u.hp > 0); }
  cmd(t, c) {
    if (this.over) return false; const [op, a, b] = c, C = this.cap[t];
    if (op === 'stick') { const x = num(a, -20, 20), y = num(b, -20, 20); if (x === null || y === null) return false; const l = hyp(x, y); C.sx = l > 20 ? x / l : x / 20; C.sy = l > 20 ? y / l : y / 20; return true; }
    if (op === 'stay') { const l = this.band(t).filter((u) => !u.post); if (!l.length || C.dead > 0) return false; l.forEach((u, i) => { u.post = this.spot(C.x + SLOT[i % 10][0], C.y + SLOT[i % 10][1], C); }); this.ev.push({ k: 'stay', team: t }); return true; }
    if (op === 'call') { for (const u of this.band(t)) u.post = null; this.ev.push({ k: 'call', team: t, u: C }); return true; }
    if (op === 'post') { // send the few nearest to hold a spot
      const x = num(a, 0.3, W - 0.3), y = num(b, 0.3, H - 0.3); if (x === null || y === null) return false; const p = this.free(x, y), l = this.band(t).filter((u) => !u.post).sort((u, v) => hyp(u.x - x, u.y - y) - hyp(v.x - x, v.y - y) || u.id - v.id).slice(0, R.squad); if (!l.length) return false;
      const near = this.band(t).filter((u) => u.post && hyp(u.post.x - p.x, u.post.y - p.y) < 1).length; l.forEach((u, i) => { const s = HOLD[(near + i) % HOLD.length]; u.post = this.free(p.x + s[0], p.y + s[1]); }); this.ev.push({ k: 'post', team: t, x: p.x, y: p.y, n: l.length }); return true; }
    if (op === 'back') { const x = num(a, 0, W), y = num(b, 0, H); if (x === null || y === null) return false; const l = this.band(t).filter((u) => u.post && Math.min(hyp(u.x - x, u.y - y), hyp(u.post.x - x, u.post.y - y)) < 1.2); if (!l.length) return false; for (const u of l) u.post = null; this.ev.push({ k: 'call', team: t, u: C }); return true; }
    if (op === 'rush') { // at the enemy nearest the spot given, else the nearest one to you, else the way you face
      if (C.dead > 0 || C.cool > 0) return false; const l = this.band(t).filter((u) => !u.post); if (!l.length) return false; const x = num(a, 0, W), y = num(b, 0, H); let e = null, bd = 1.6; const E = this.U.filter((q) => q.team !== t && q.hp > 0 && !(q.dead > 0));
      if (x !== null && y !== null) for (const q of E) { const d = hyp(q.x - x, q.y - y); if (d < bd) { bd = d; e = q; } } if (!e) { bd = 5; for (const q of E) { const d = hyp(q.x - C.x, q.y - C.y); if (d < bd) { bd = d; e = q; } } }
      let dx = e ? e.x - C.x : C.fx, dy = e ? e.y - C.y : C.fy; const n = hyp(dx, dy) || 1; dx /= n; dy /= n; C.cool = R.rushCd; for (const u of l) { u.rush = R.rush; u.rx = dx; u.ry = dy; u.bash = 0; } this.ev.push({ k: 'rush', team: t, u: C }); return true; }
    return false;
  }
  // the nearest open ground to a point
  free(x, y) { for (let r = 0; r < 14; r++) for (const [i, j] of RING) { const a = clamp(x + i * r * 0.15, 0.3, W - 0.3), b = clamp(y + j * r * 0.15, 0.3, H - 0.3); if (!blocked(a, b, 0.28)) return { x: a, y: b }; } return { x: 5, y: 7.5 }; }
  // which way to walk to get there, round the walls
  way(u, x, y) { let dx = x - u.x, dy = y - u.y; const d = hyp(dx, dy); if (d < 0.01) return [0, 0]; dx /= d; dy /= d; if (d < 0.6) return [dx, dy]; const s = u.id % 2 ? 1 : -1, ok = (a, b) => { for (let k = 0.3; k <= 1.35 && k <= d; k += 0.35) if (blocked(u.x + a * k, u.y + b * k, 0.27)) return false; return true; }; let best = null; for (const [c, q] of TURN) { for (const m of q ? [s, -s] : [1]) { const a = dx * c - dy * q * m, b = dy * c + dx * q * m; if (ok(a, b)) { const v = c * 2 + (u.wx || 0) * a + (u.wy || 0) * b; if (!best || v > best[2]) best = [a, b, v]; } } if (best && !q) break; } if (!best) return [dx, dy]; u.wx = best[0]; u.wy = best[1]; return best; }
  spot(x, y, C) { x = clamp(x, 0.3, W - 0.3); y = clamp(y, 0.3, H - 0.3); return blocked(x, y, 0.25) ? { x: C.x, y: C.y } : { x, y }; }
  move(u, dx, dy) { const r = 0.24; if (!blocked(u.x + dx, u.y, r)) u.x += dx; else if (Math.abs(dy) < Math.abs(dx) * 0.4) u.y += (this.side(u) * Math.abs(dx)) * 0.8; if (!blocked(u.x, u.y + dy, r)) u.y += dy; else if (Math.abs(dx) < Math.abs(dy) * 0.4) { const s = this.sideX(u) * Math.abs(dy) * 0.8; if (!blocked(u.x + s, u.y, r)) u.x += s; } u.x = clamp(u.x, 0.3, W - 0.3); u.y = clamp(u.y, 0.3, H - 0.3); }
  wallAt(u) { let b = null, bd = 9; for (const w of WALLS) { const d = hyp(u.x - clamp(u.x, w[0], w[0] + w[2]), u.y - clamp(u.y, w[1], w[1] + w[3])); if (d < bd) { bd = d; b = w; } } return b; }
  side(u) { const w = this.wallAt(u); return u.y < w[1] + w[3] / 2 ? -1 : 1; } sideX(u) { const w = this.wallAt(u); return u.x < w[0] + w[2] / 2 ? -1 : 1; } // slide round the nearer end of a wall
  hurt(u, d, by) { if (u.hp <= 0 || u.dead > 0) return; u.hp -= d; u.hurt = this.t; this.ev.push({ k: 'hit', u }); if (u.hp > 0) return; this.ev.push({ k: 'die', u, by }); if (u.boss) { u.dead = R.dead; for (const q of this.band(u.team)) if (!q.post) q.post = { x: q.x, y: q.y }; } }
  step(dt) {
    if (this.over) return; this.t += dt; const live = this.U.filter((u) => u.hp > 0);
    for (const t of [0, 1]) { const n = this.band(t).length; if (n < R.cap) { this.next[t] += dt; if (this.next[t] >= (SPAWN[n] ?? 9)) { this.next[t] = 0; this.add(t); } }
      const C = this.cap[t]; C.cool = Math.max(0, C.cool - dt); if (C.dead > 0) { C.dead -= dt; if (C.dead <= 0) { C.dead = 0; C.hp = R.chp; C.x = FORT[t].x; C.y = FORT[t].y + (t ? 1.6 : -1.6); C.px = C.x; C.py = C.y; this.ev.push({ k: 'back', u: C }); } } }
    this.flip = !this.flip;
    for (const u of this.flip ? [...live].reverse() : live) {
      if (u.hp <= 0) continue; const C = this.cap[u.team]; u.cd -= dt; if (u.boss && this.t - u.hurt > 3) u.hp = Math.min(u.max, u.hp + R.regen * dt);
      if (u.boss) { const l = hyp(u.sx, u.sy); if (l > 0.05) { this.move(u, u.sx * R.speed * dt, u.sy * R.speed * dt); u.fx = u.sx / l; u.fy = u.sy / l; } }
      else if (u.rush > 0) { u.rush -= dt; this.move(u, u.rx * R.rushV * dt, u.ry * R.rushV * dt); if (!u.bash) for (const e of live) if (e.team !== u.team && e.hp > 0 && hyp(e.x - u.x, e.y - u.y) < 0.62) { u.bash = 1; u.rush = 0; this.hurt(e, R.bash, u); this.ev.push({ k: 'bash', x: e.x, y: e.y }); break; } }
      else { let tx, ty; if (u.post) { tx = u.post.x; ty = u.post.y; } else { const i = live.filter((q) => q.team === u.team && !q.boss && !q.post && q.id < u.id).length, s = SLOT[i % 10], fx = C.fx, fy = C.fy; tx = C.x - fx * s[1] + fy * s[0]; ty = C.y - fy * s[1] - fx * s[0]; } const dx = tx - u.x, dy = ty - u.y, d = hyp(dx, dy); if (d > 0.12) { const v = Math.min(d / dt, (u.post ? R.speed : R.follow) * (d < 0.5 ? d * 2 : 1)); const [wx, wy] = this.way(u, tx, ty); this.move(u, wx * v * dt, wy * v * dt); } }
      if (u.cd <= 0 && u.rush <= 0) { let e = null, bd = R.range; for (const q of live) if (q.team !== u.team && q.hp > 0) { const d = hyp(q.x - u.x, q.y - u.y); if (d < bd && clear(u, q)) { bd = d; e = q; } } if (e) { const d = hyp(e.x - u.x, e.y - u.y) || 1; u.cd = R.rate * (0.92 + this.r.next() * 0.16); u.shot = this.t; this.shots.push({ team: u.team, x: u.x, y: u.y, vx: ((e.x - u.x) / d) * R.shot, vy: ((e.y - u.y) / d) * R.shot, life: 0.72, by: u.id }); this.ev.push({ k: 'shot', u }); } } // shots fly: step aside and they miss
    }
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const a = live[i], b = live[j]; if (a.hp <= 0 || b.hp <= 0) continue; const dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy) || 0.01, m = a.team === b.team ? 0.5 : 0.6; if (d < m) { const k = (m - d) * 0.5 * Math.min(1, dt * 10); this.move(a, (-dx / d) * k, (-dy / d) * k); this.move(b, (dx / d) * k, (dy / d) * k); } }
    for (const s of this.shots) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; if (blocked(s.x, s.y)) { s.life = 0; continue; } for (const u of live) if (u.team !== s.team && u.hp > 0 && hyp(u.x - s.x, u.y - s.y) < (u.boss ? 0.34 : 0.28)) { this.hurt(u, R.dmg, null); s.life = 0; break; } } this.shots = this.shots.filter((s) => s.life > 0);
    const held = [0, 1].map((t) => this.camps.filter((c) => c.own === t).length); this.up = held[0] > held[1] ? 0 : held[1] > held[0] ? 1 : -1; // only the side holding more camps gets to fire, so a side that is behind loses nothing more once it evens things up
    for (const c of this.camps) {
      const n = [0, 1].map((t) => live.filter((u) => u.team === t && u.hp > 0 && hyp(u.x - c.x, u.y - c.y) < R.camp).length); c.n = n;
      for (const t of [0, 1]) if (n[t] && !n[1 - t] && c.own !== t) { if (c.by !== t) { c.by = t; c.p = 0; } c.p += (dt / R.take) * (1 + Math.min(3, n[t] - 1) * 0.25); if (c.p >= 1) { c.own = t; c.p = 0; c.gun = 1; this.ev.push({ k: 'camp', team: t, c }); } } if (!n[0] && !n[1]) c.p = 0;
      if (c.own >= 0 && c.own === this.up) { c.gun -= dt; if (c.gun <= 0) { c.gun = R.every * (this.t > R.late * 1.5 ? 0.33 : this.t > R.late ? 0.6 : 1); this.balls.push({ team: c.own, x: c.x, y: c.y, t: 0 }); this.ev.push({ k: 'gun', c }); } }
    }
    for (const b of this.balls) { b.t += dt; if (b.t >= R.fly) { const o = 1 - b.team; this.fort[o]--; this.fort[b.team]++; // a hit takes a stone from their fort and adds it to yours: nothing lost is lost for good
      this.fhit[o] = this.t; this.ev.push({ k: 'boom', team: o }); if (this.fort[o] > 0) while (this.lost[o] < R.walls - 1 && this.fort[o] <= R.fort * (1 - (this.lost[o] + 1) / R.walls)) { this.lost[o]++; this.rally(o); } if (this.fort[o] <= 0) { this.over = { w: b.team }; this.ev.push({ k: 'over', w: b.team }); return; } } } this.balls = this.balls.filter((b) => b.t < R.fly);
    this.U = this.U.filter((u) => u.hp > 0 || u.boss);
    if (this.t >= R.stop && this.fort[0] !== this.fort[1]) { this.over = { w: this.fort[0] > this.fort[1] ? 0 : 1 }; this.ev.push({ k: 'over', w: this.over.w }); }
  }
  movers() { return [...this.U, ...this.shots]; }
  nums() { return [this.t, this.r.s, ...this.fort, ...this.camps.map((c) => c.own), ...this.U.flatMap((u) => [u.id, u.x, u.y, u.hp])]; }
}
export class Bot {
  constructor(sim, team, skill = 1, seed = 1) { this.o = { flee: 22, gap: 0, jink: 0.7, stay: 6, split: 0.5, dist: 0.2, foe: 0.6, rush: 2.3, ...(skill > 1 ? { flee: 0, gap: -1, jink: 1.2, rush: 2.8 } : {}) }; this.g = sim; this.team = team; this.k = skill; this.r = new Rng(seed); this.wait = 0.5; this.steer = 0; this.goal = CAMPS[[0, 2][(this.r.next() * 2) | 0]]; this.side = this.r.next() < 0.5 ? 1 : -1; }
  way(C, x, y) { // steer round walls
    let dx = x - C.x, dy = y - C.y; const d = hyp(dx, dy); if (d < 0.2) return [0, 0]; dx /= d; dy /= d; const ok = (a, b) => ![0.5, 1, 1.5].some((k) => k <= d + 0.3 && blocked(C.x + a * k, C.y + b * k, 0.32));
    for (const [c, s] of [[1, 0], [0.87, 0.5], [0.87, -0.5], [0.5, 0.87], [0.5, -0.87], [0, 1], [0, -1]]) { const a = dx * c - dy * s * this.side, b = dy * c + dx * s * this.side; if (ok(a, b)) return [a, b]; } return [dx, dy];
  }
  step(dt) {
    const g = this.g, t = this.team, C = g.cap[t], E = g.cap[1 - t]; if (g.over) return; this.wait -= dt; this.steer -= dt; if (C.dead > 0) return;
    const near = (o, tm, r) => g.U.filter((u) => u.team === tm && u.hp > 0 && hyp(u.x - o.x, u.y - o.y) < r), mine = g.band(t).filter((u) => !u.post), us = near(C, t, 3.2).length, them = near(C, 1 - t, 3.8).length;
    if (this.wait <= 0) { this.wait = [2.2, 1.1, 0.6][this.k] * (0.8 + this.r.next() * 0.4); const posted = g.band(t).filter((u) => u.post);
      const val = (c) => { const foe = near(c, 1 - t, 2.2).length, own = near(c, t, 1.6).length, d = hyp(c.x - C.x, c.y - C.y); return (c.own === t ? (foe ? 2.2 : 0.2) : 2) - d * this.o.dist - Math.max(0, foe - mine.length) * this.o.foe + (c.own === t && own ? -0.5 : 0) + this.r.next() * 0.3; };
      this.goal = g.camps.reduce((a, b) => (val(b) > val(a) ? b : a)); if (C.hp < this.o.flee && them > 0 && this.k > 0) this.run = 1.8;
      const c = g.camps.find((q) => q.own === t && hyp(q.x - C.x, q.y - C.y) < 0.8), guard = c ? posted.filter((u) => hyp(u.post.x - c.x, u.post.y - c.y) < 1.8).length : 9;
      const spare = this.k > 0 && mine.length >= this.o.stay, open = spare && g.camps.find((q) => q.own !== t && q !== this.goal && !near(q, 1 - t, 2.4).length && !posted.some((u) => hyp(u.post.x - q.x, u.post.y - q.y) < 1.5));
      if (spare && c && !them && guard === 0) g.cmd(t, ['post', c.x, c.y]); else if (open && this.r.next() < this.o.split) g.cmd(t, ['post', open.x, open.y]); else if (posted.length && mine.length < 3) { const far = this.k > 0 ? posted.find((u) => !g.camps.some((q) => q.own === t && hyp(u.post.x - q.x, u.post.y - q.y) < 1.5)) : posted[0]; if (far) g.cmd(t, ['back', far.post.x, far.post.y]); else if (them) g.cmd(t, ['call']); } }
    if (this.k > 0 && C.cool <= 0 && mine.length >= 3 && near(C, 1 - t, this.o.rush).length >= (this.k > 1 ? 1 : 2)) g.cmd(t, ['rush']);
    if (this.steer > 0) return; this.steer = [0.4, 0.2, 0.12][this.k]; let x, y; this.run = (this.run || 0) - this.steer;
    if (this.run > 0) [x, y] = this.way(C, FORT[t].x, FORT[t].y); else { [x, y] = this.way(C, this.goal.x, this.goal.y);
      if (them > us + this.o.gap && this.k > 0) { const e = near(C, 1 - t, 3.8).sort((a, b) => hyp(a.x - C.x, a.y - C.y) - hyp(b.x - C.x, b.y - C.y))[0]; if (e) { x = C.x - e.x; y = C.y - e.y; const l = hyp(x, y) || 1; x /= l; y /= l; } }
      else if (this.k > 1 && them) { if (this.r.next() < 0.12) this.jink = -(this.jink || 1); const j = (this.jink || 1) * this.o.jink; [x, y] = [x - y * j, y + x * j]; } } // keep moving sideways so shots miss
    g.cmd(t, ['stick', Math.round(x * 18), Math.round(y * 18)]);
  }
}
