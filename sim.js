// Fog of war prototype: rules only, no drawing. Map is 9 x 14 tiles; tile (x, y) has its centre at (x + .5, y + .5).
// Maps are 9 x 14 and look the same from both sides (turned half round), so either player can be at the bottom. Bases never move.
export const MAPS = [
  { name: 'Crossroads', towers: [[0.5, 6.5], [8.5, 7.5]], rows: [
    '.........',
    '.........',
    '.........',
    '..#...#..',
    '..#...#..',
    '......#..',
    '...##....',
    '....##...',
    '..#......',
    '..#...#..',
    '..#...#..',
    '.........',
    '.........',
    '.........',
  ] },
  // high ground (h): nobody on low ground can see up onto it, unless they stand right next to it. The eyes sit on high ground
  { name: 'High Ground', towers: [[0.5, 6.5], [8.5, 7.5]], rows: [
    '.........',
    '.........',
    '.........',
    '..#...#..',
    '..#...#..',
    'hh....#..',
    'hh.##..hh',
    'hh..##.hh',
    '..#....hh',
    '..#...#..',
    '..#...#..',
    '.........',
    '.........',
    '.........',
  ] },
  // portals: step on one, come out of its twin across the map. Each side has one end of both pairs near home
  { name: 'Portals', towers: [[0.5, 6.5], [8.5, 7.5]], portals: [[[0, 9], [8, 4]], [[8, 9], [0, 4]]], rows: [
    '.........',
    '.........',
    '.........',
    '..#...#..',
    '..#...#..',
    '......#..',
    '...##....',
    '....##...',
    '..#......',
    '..#...#..',
    '..#...#..',
    '.........',
    '.........',
    '.........',
  ] },
  // tall grass (g): units in it are hidden from anyone not right next to them, until they shoot
  { name: 'Tall Grass', towers: [[0.5, 6.5], [8.5, 7.5]], rows: [
    '.........',
    '.........',
    '.........',
    '..#...#..',
    'gg#...#..',
    '...ggg#..',
    '...##..gg',
    'gg..##...',
    '..#ggg...',
    '..#...#gg',
    '..#...#..',
    '.........',
    '.........',
    '.........',
  ] },
];
export const mapOf = (gid) => [...String(gid)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7) % MAPS.length; // a friend match's map comes from its id
export const MAP = [...MAPS[0].rows]; // the map in play. Changed in place by useMap, so everything that imported it sees the new one
export const W = 9, H = 14, TYPES = ['blade', 'cannon', 'shield']; // red beats green, green beats blue, blue beats red
export const BEATS = { blade: 'cannon', cannon: 'shield', shield: 'blade' }, LOSES = { cannon: 'blade', shield: 'cannon', blade: 'shield' };
export const R = {
  start: 3, cap: 6, build: 9, hp: 100, dmg: 18, rate: 0.8, range: 1.55, sight: 2.7, chase: 2.6, speed: 0.95, back: 2, arc: 1.6, good: 2, bad: 0.5,
  hearts: 3, heart: 40, gun: 0, gunRange: 2.3, baseSight: 3.4, heal: 15, healR: 3.4, healWait: 2, refill: 2, calm: 3, towerSight: 3.3, take: 1.6, late: 150, every: 30, stop: 270,
  form: 1.6, runBoost: 1.15, runT: 1, runCd: 5, drain: 1, // group shape kept up to this radius; a short burst of speed when running from a fight; late on, towers wear the other base down (hp a second)
};
export const BASES = [{ x: 4.5, y: 12.5 }, { x: 4.5, y: 1.5 }], TOWERS = [{ x: 0.5, y: 6.5 }, { x: 8.5, y: 7.5 }];
const fields = new Map(); // one distance field per destination tile, for the map in play
export const PORT = new Map(); // portal tile -> its twin, for the map in play
export function useMap(i) { const m = MAPS[i] || MAPS[0]; m.rows.forEach((r, y) => (MAP[y] = r)); m.towers.forEach(([x, y], k) => Object.assign(TOWERS[k], { x, y })); fields.clear(); PORT.clear(); for (const [[a, b], [c, d]] of m.portals || []) { PORT.set(b * W + a, [c, d]); PORT.set(d * W + c, [a, b]); } }
// Two linked devices run their own copy of a match, so every result must have the same bits in every browser. Browsers disagree on the
// last digits of Math.atan2 and Math.hypot; these use only + - * / and sqrt, which are exact everywhere.
const TAU = 6.283185307179586, QT = 1.5707963267948966;
const at1 = (x) => { let k = 0; const s = x < 0; if (s) x = -x; if (x > 0.4142135623730951) { x = (x - 1) / (x + 1); k = TAU / 8; } const q = x * x; let r = 0; for (let n = 25; n >= 1; n -= 2) r = 1 / n - q * r; r = r * x + k; return s ? -r : r; };
export const atan2 = (y, x) => { if (x === 0 && y === 0) return 0; const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y; let r = ay <= ax ? at1(ay / ax) : QT - at1(ax / ay); if (x < 0) r = TAU / 2 - r; return y < 0 ? -r : r; };
export const hyp = (x, y) => Math.sqrt(x * x + y * y);
const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
export const wall = (x, y) => !inB(x, y) || MAP[y][x] === '#', solid = (x, y) => wall(x, y) || BASES.some((b) => b.x === x + 0.5 && b.y === y + 0.5);
export const tile = (x, y) => (inB(x, y) ? MAP[y][x] : '#'), NEAR = 1.3, THREAT = 3.2; // THREAT: an enemy this close makes walking away a retreat. NEAR: how close you must be to see into grass or up onto high ground
export const mult = (a, b) => (!a || !b || a === b ? 1 : BEATS[a] === b ? R.good : R.bad);
export const angle = (a, b) => Math.abs(((a - b + Math.PI) % 6.28318 + 6.28318) % 6.28318 - Math.PI);

export function field(tx, ty) {
  const key = ty * W + tx; let f = fields.get(key); if (f) return f; f = new Float32Array(W * H).fill(1e9); f[key] = 0; const q = [[0, tx, ty]];
  while (q.length) { let bi = 0; for (let i = 1; i < q.length; i++) if (q[i][0] < q[bi][0]) bi = i; const [d, x, y] = q.splice(bi, 1)[0]; if (d > f[y * W + x]) continue;
    for (let dx = -1; dx < 2; dx++) for (let dy = -1; dy < 2; dy++) { if (!dx && !dy) continue; const a = x + dx, b = y + dy; if (solid(a, b) || (dx && dy && (solid(x + dx, y) || solid(x, y + dy)))) continue; const n = d + (dx && dy ? 1.414 : 1); if (n < f[b * W + a] - 1e-6) { f[b * W + a] = n; q.push([n, a, b]); } }
    const pp = PORT.get(y * W + x); if (pp && d + 1 < f[pp[1] * W + pp[0]] - 1e-6) { f[pp[1] * W + pp[0]] = d + 1; q.push([d + 1, pp[0], pp[1]]); } }
  fields.set(key, f); return f;
}
export const pathLen = (x, y, tx, ty) => field(tx, ty)[Math.floor(y) * W + Math.floor(x)];
export function route(x, y, tx, ty, top = 0) { const f = field(tx, ty), out = [[x, y]]; let a = Math.floor(x), b = Math.floor(y); for (let n = 0; n < 60 && (a !== tx || b !== ty); n++) { const s = next(f, a, b, top); if (!s) break; [a, b] = s; out.push([a + 0.5, b + 0.5]); } return out; }
// the top side looks at neighbours in the mirrored order, so equal choices break the same way for both sides (the map is the same turned round)
function next(f, x, y, top) { let best = null, bd = f[y * W + x]; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const dx = top ? -i : i, dy = top ? -j : j; const a = x + dx, b = y + dy; if ((!dx && !dy) || solid(a, b) || (dx && dy && (solid(x + dx, y) || solid(x, y + dy)))) continue; const d = f[b * W + a] + (dx && dy ? 0.02 : 0); if (d < bd) { bd = d; best = [a, b]; } } const pp = PORT.get(y * W + x); if (pp && f[pp[1] * W + pp[0]] + 0.5 < bd) best = pp; return best; }

export class Game {
  constructor(types = false, seed = 1, rules, map = 0) {
    this.map = map; useMap(map);
    this.R = { ...R, ...rules }; this.types = types; this.s = seed >>> 0 || 1; this.t = 0; this.units = []; this.ev = []; this.over = null; this.id = 1;
    this.base = BASES.map((b) => ({ ...b, hp: this.R.hearts * this.R.heart, calm: 0, gt: 0, build: 0, next: 'blade' }));
    this.towers = TOWERS.map((t) => ({ ...t, own: -1, p: 0, by: -1 }));
    this.mem = [[], []]; // what each side last saw
    for (const t of [0, 1]) for (let i = 0; i < this.R.start; i++) this.spawn(t, types ? TYPES[i % 3] : null, i);
    this.ev.length = 0; this.see();
  }
  rnd() { let t = (this.s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  alive(t) { return this.units.filter((u) => u.team === t && u.hp > 0); }
  hearts(t) { return Math.max(0, Math.ceil(this.base[t].hp / this.R.heart - 1e-6)); }
  spawn(team, type) {
    const b = this.base[team], f = team ? 1 : -1, u = { id: this.id++, team, type, hp: this.R.hp, max: this.R.hp, x: b.x, y: b.y + f * 1.0, face: f * 1.5708, gx: 0, gy: 0, go: false, foe: null, cd: 0.3, born: this.t, hurtT: -9, atkT: -9, stun: 0, seen: [false, false] };
    u.seen[team] = true; this.units.push(u); this.order([u], b.x, b.y + f * 2, true); this.ev.push({ k: 'spawn', u }); return u;
  }
  // free tiles round a point, nearest first, so a group ends up side by side instead of on top of each other
  slots(x, y, n, skip) {
    const tx = Math.max(0, Math.min(W - 1, Math.floor(x))), ty = Math.max(0, Math.min(H - 1, Math.floor(y))), taken = new Set(); for (const u of this.units) if (u.hp > 0 && u.team === skip[0].team && !skip.includes(u)) taken.add(u.gy * W + u.gx);
    const c = [], top = skip[0].team; for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) { const a = top ? W - 1 - i : i, b = top ? H - 1 - j : j; if (!solid(a, b)) c.push([hyp(a + 0.5 - x, b + 0.5 - y) + (taken.has(b * W + a) ? 50 : 0) + hyp(a - tx, b - ty) * 0.2, a, b]); } c.sort((p, q) => p[0] - q[0]);
    let s = c.slice(0, 1); for (const q of c) { if (s.length >= n) break; if (!s.includes(q) && field(s[0][1], s[0][2])[q[2] * W + q[1]] < 4.5) s.push(q); } return s.slice(0, n);
  }
  // where each unit of a group ends up: [[unit, tile x, tile y], ...]. A group keeps its shape, so it arrives side by side instead of
  // strung out in a line, and a loose group pulls together a little
  plan(us, x, y) {
    us = us.filter((u) => u.hp > 0); if (!us.length) return [];
    const E = this.base[1 - us[0].team], raid = hyp(E.x - x, E.y - y) < 1.3;
    if (!this.R.form || us.length < 2 || raid) { const s = this.slots(x, y, us.length, us), left = [...us], out = []; for (const q of s) { let b = left[0]; for (const u of left) if (hyp(u.x - q[1], u.y - q[2]) < hyp(b.x - q[1], b.y - q[2])) b = u; left.splice(left.indexOf(b), 1); out.push([b, q[1], q[2]]); } return out; }
    const tx = Math.max(0, Math.min(W - 1, Math.floor(x))), ty = Math.max(0, Math.min(H - 1, Math.floor(y))), f = field(tx, ty), taken = new Set();
    for (const u of this.units) if (u.hp > 0 && u.team === us[0].team && !us.includes(u)) taken.add(u.gy * W + u.gx);
    let cx = 0, cy = 0; for (const u of us) { cx += u.x; cy += u.y; } cx /= us.length; cy /= us.length;
    let r = 0; for (const u of us) r = Math.max(r, hyp(u.x - cx, u.y - cy)); const k = r > this.R.form ? this.R.form / r : 1;
    const used = new Set(), out = [];
    for (const u of [...us].sort((a, b) => a.id - b.id)) {
      const wx = x + (u.x - cx) * k, wy = y + (u.y - cy) * k; let best = -1, bd = 1e9;
      for (let j = 0; j < W * H; j++) { const i = us[0].team ? W * H - 1 - j : j, a = i % W, b = (i - a) / W; if (used.has(i) || solid(a, b) || f[i] > 4.5) continue; const d = hyp(a + 0.5 - wx, b + 0.5 - wy) + (taken.has(i) ? 50 : 0) + f[i] * 0.05; if (d < bd) { bd = d; best = i; } }
      if (best < 0) best = ty * W + tx; used.add(best); out.push([u, best % W, (best - (best % W)) / W]);
    }
    return out;
  }
  // Is this order a retreat? It is when units with an enemy close by are sent away from it: further off than they are now, not towards it
  // or past it, and not into the arms of somebody else. A group retreats together, so one hurt unit's friends don't stop to fight
  fleeing(us, x, y) {
    us = us.filter((u) => u.hp > 0); if (!us.length) return false; const t = us[0].team, E = this.base[1 - t]; if (hyp(E.x - x, E.y - y) < 1.3) return false; let cx = 0, cy = 0; for (const u of us) { cx += u.x; cy += u.y; }
    const vx = x - cx / us.length, vy = y - cy / us.length, v = hyp(vx, vy); if (v < 0.3) return false; const seen = this.units.filter((e) => e.team !== t && e.hp > 0 && e.seen[t]); let any = false;
    for (const u of us) {
      const near = seen.filter((e) => hyp(e.x - u.x, e.y - u.y) < THREAT); if (!near.length) continue; let d0 = 1e9, d1 = 1e9, n = null;
      for (const e of near) { const d = hyp(e.x - u.x, e.y - u.y); if (d < d0) { d0 = d; n = e; } d1 = Math.min(d1, hyp(e.x - u.x - vx, e.y - u.y - vy)); }
      if (d1 < d0 + 0.3 || (vx * (n.x - u.x) + vy * (n.y - u.y)) / (v * (d0 || 1)) > 0.17 || seen.some((e) => !near.includes(e) && hyp(e.x - u.x - vx, e.y - u.y - vy) < this.R.range)) return false; any = true;
    }
    return any;
  }
  // am: attack-move, stopping to fight what they meet (unless it is a retreat). Otherwise a plain move: no fighting until they get there
  order(us, x, y, quiet, am = true) {
    us = us.filter((u) => u.hp > 0); if (!us.length || this.over) return; const E = this.base[1 - us[0].team], raid = hyp(E.x - x, E.y - y) < 1.3, flee = am && !quiet && this.fleeing(us, x, y); if (flee) am = false;
    for (const [b, gx, gy] of this.plan(us, x, y)) { const R = this.R;
      // running from a fight: a unit hurt or fighting a moment ago, sent away from its enemy, gets a short burst of speed
      if (R.runT && this.t - (b.runAt ?? -99) > R.runCd && (this.t - b.hurtT < 1.5 || b.foe)) { const e = this.units.find((q) => q.id === b.foe) || b.lastBy, w = next(field(gx, gy), Math.floor(b.x), Math.floor(b.y), b.team);
        if (e && w && angle(atan2(w[1] + 0.5 - b.y, w[0] + 0.5 - b.x), atan2(e.y - b.y, e.x - b.x)) > 1.75) { b.runAt = this.t; b.run = this.t + R.runT; this.ev.push({ k: 'dash', u: b }); } }
      b.mark = null; b.gx = gx; b.gy = gy; b.go = true; b.am = am; b.flee = flee; b.fleeT = this.t; b.ordT = this.t; b.raid = raid; }
    if (!quiet) this.ev.push({ k: 'order', team: us[0].team });
  }
  // focus fire: these units go after one enemy and shoot only it, until it dies or is lost in the dark
  focus(us, e) {
    us = us.filter((u) => u.hp > 0 && u.team !== e.team); if (!us.length || this.over || e.hp <= 0 || !e.seen[us[0].team]) return;
    for (const u of us) { u.mark = e.id; u.go = u.flee = false; u.raid = false; u.ordT = this.t; } this.ev.push({ k: 'order', team: us[0].team, focus: e });
  }
  focusBase(us) { us = us.filter((u) => u.hp > 0); if (!us.length || this.over) return; for (const u of us) { u.mark = -1; u.go = u.flee = false; u.raid = true; u.ordT = this.t; } this.ev.push({ k: 'order', team: us[0].team }); }
  eyes(t) { const hi = (x, y) => tile(Math.floor(x), Math.floor(y)) === 'h', e = this.alive(t).map((u) => [u.x, u.y, this.R.sight, hi(u.x, u.y)]); e.push([this.base[t].x, this.base[t].y, this.R.baseSight, false]); for (const w of this.towers) if (w.own === t) e.push([w.x, w.y, this.R.towerSight, hi(w.x, w.y)]); return e; }
  lit(t, x, y) { const k = tile(Math.floor(x), Math.floor(y)); return this.E[t].some((e) => { const d = hyp(e[0] - x, e[1] - y); return d < e[2] && (d < NEAR || (k !== 'g' && (k !== 'h' || e[3]))); }); }
  see() {
    this.E = [this.eyes(0), this.eyes(1)];
    for (const u of this.units) if (u.hp > 0) { const o = 1 - u.team, was = u.seen[o]; u.seen[o] = this.lit(o, u.x, u.y) || this.t - (u.gave ?? -9) < 1; const M = this.mem[o]; if (u.seen[o]) { const i = M.findIndex((m) => m.id === u.id); if (i >= 0) M.splice(i, 1); if (!was) this.ev.push({ k: 'spot', u }); } else if (was) M.push({ id: u.id, type: u.type, x: u.x, y: u.y, t: this.t, face: u.face }); }
    for (const t of [0, 1]) this.mem[t] = this.mem[t].filter((m) => this.t - m.t < 14 && !this.lit(t, m.x, m.y));
  }
  hurt(u, d, src, m, back) {
    u.hp -= d * m * (back ? this.R.back : 1); if (src && src.team !== undefined && !src.gun) u.lastBy = src; u.hurtT = this.t; this.ev.push({ k: 'hit', u, src, m, back });
    if (u.hp <= 0) { u.diedT = this.t; this.ev.push({ k: 'die', u, src }); }
  }
  hurtBase(t, d, src) {
    const b = this.base[t]; if (b.calm > 0 || this.over) return; const was = this.hearts(t); b.hp = Math.max(b.hp - d, (was - 1) * this.R.heart); b.hurtT = this.t; if (src) this.ev.push({ k: 'bhit', team: t, src }); if (b.hp > (was - 1) * this.R.heart + 1e-6) return;
    if (b.hp <= 0) { this.over = { w: 1 - t }; this.ev.push({ k: 'over', w: 1 - t }); return; }
    b.calm = this.R.calm; this.ev.push({ k: 'heart', team: t }); // a lost heart throws the attackers back and brings help
    for (const u of this.units) if (u.hp > 0 && u.team !== t) { const dx = u.x - b.x, dy = u.y - b.y, l = hyp(dx, dy) || 1; if (l < 3.4) { u.kx = (dx / l) * 5; u.ky = (dy / l) * 5; u.stun = 1; } }
    for (let i = 0; i < this.R.refill; i++) this.spawn(t, this.types ? b.next : null);
  }
  step(dt) {
    if (this.over) return; const R = this.R; this.t += dt;
    for (const t of [0, 1]) { // each base builds by itself, at the same speed, up to the cap
      const b = this.base[t]; b.calm = Math.max(0, b.calm - dt); if (this.alive(t).length < R.cap && this.t < R.stop) { b.build += dt / R.build; if (b.build >= 1) { b.build = 0; this.spawn(t, this.types ? b.next : null); } }
      b.gt -= dt; let e = null; for (const u of this.units) if (u.hp > 0 && u.team !== t) { const d = hyp(u.x - b.x, u.y - b.y); if (d < R.gunRange && (!e || d < hyp(e.x - b.x, e.y - b.y))) e = u; } if (e && b.gt <= 0) { b.gt = R.rate; b.shotT = this.t; this.ev.push({ k: 'gun', team: t, u: e }); this.hurt(e, R.gun * R.rate, { x: b.x, y: b.y, team: t, gun: true }, 1, false); }
      for (const u of this.units) if (u.hp > 0 && u.team === t && hyp(u.x - b.x, u.y - b.y) < R.healR && this.t - u.hurtT > R.healWait) { if (u.hp < u.max) u.healT = this.t; u.hp = Math.min(u.max, u.hp + R.heal * dt); } // near home and out of the fight: mend
    }
    // late on, both bases lose a heart at a time until each has one left: the side behind is never out of it
    const n = this.t < R.late ? 0 : 1 + Math.floor((this.t - R.late) / R.every); if (n > (this.crumbled || 0)) { this.crumbled = n; let any = false; for (const b of this.base) { const h = Math.ceil(b.hp / R.heart - 1e-6); if (h > 1) { b.hp -= R.heart; any = true; } } if (any) this.ev.push({ k: 'crumble', last: this.hearts(0) === 1 && this.hearts(1) === 1 }); }
    if (R.drain && this.t >= R.late) { const o = [0, 1].map((t) => this.towers.filter((w) => w.own === t).length); if (o[0] !== o[1]) { this.hurtBase(o[0] > o[1] ? 1 : 0, R.drain * dt, null); if (this.over) return; } } // late on, holding more towers wears the other base down
    for (const w of this.towers) { const n = [0, 1].map((t) => this.alive(t).filter((u) => hyp(u.x - w.x, u.y - w.y) < 0.9).length); for (const t of [0, 1]) if (n[t] && !n[1 - t] && w.own !== t) { if (w.by !== t) { w.by = t; w.p = 0; } w.p += dt / R.take; if (w.p >= 1) { w.own = t; w.p = 0; this.ev.push({ k: 'tower', team: t, w }); } } if (!n[0] && !n[1]) w.p = 0; }
    const L = this.units.filter((u) => u.hp > 0); this.flip = !this.flip; // every other step, go through the units the other way round, so no side always shoots first
    for (const u of this.flip ? [...L].reverse() : L) {
      u.cd -= dt; u.px0 = u.x; u.py0 = u.y; u.hx = u.hy = 0; if (u.kx || u.ky) { this.move(u, u.kx * dt, u.ky * dt); const k = Math.max(0, 1 - dt * 4); u.kx *= k; u.ky *= k; if (hyp(u.kx, u.ky) < 0.2) u.kx = u.ky = 0; } if (u.stun > 0) { u.stun -= dt; u.foe = null; u.moving = false; continue; }
      const toB = u.mark === -1; let mk = u.mark > 0 ? L.find((e) => e.id === u.mark && e.hp > 0 && e.seen[u.team]) : null; // mark -1: their base
      if (u.mark > 0 && !mk) { u.mark = null; u.gx = Math.max(0, Math.min(W - 1, Math.floor(u.x))); u.gy = Math.max(0, Math.min(H - 1, Math.floor(u.y))); } // gone: stay here
      const tg = toB ? this.base[1 - u.team] : mk;
      if (tg && hyp(tg.x - u.x, tg.y - u.y) > R.range + (toB ? 0.35 : 0)) { // walk up to the marked enemy or base, ignoring the rest
        const n = next(field(Math.floor(tg.x), Math.floor(tg.y)), Math.floor(u.x), Math.floor(u.y), u.team), [x, y] = n ? this.wp(u, n) : [tg.x, tg.y], d = hyp(x - u.x, y - u.y) || 1, a = atan2(y - u.y, x - u.x), da = ((a - u.face + Math.PI) % 6.28318 + 6.28318) % 6.28318 - Math.PI;
        u.face += Math.max(-5 * dt, Math.min(5 * dt, da)); u.foe = null; u.atB = false; u.moving = true; u.hx = (x - u.x) / d; u.hy = (y - u.y) / d; this.move(u, ((x - u.x) / d) * R.speed * dt, ((y - u.y) / d) * R.speed * dt); continue;
      }
      if (u.flee) { // a retreat lasts until it arrives, or until nobody has been close for a moment. Then it is an ordinary attack-move again
        if (!u.go) u.flee = false; else if (L.some((e) => e.team !== u.team && e.hp > 0 && e.seen[u.team] && hyp(e.x - u.x, e.y - u.y) < THREAT + 0.2)) u.fleeT = this.t; else if (this.t - u.fleeT > 1.2) { u.flee = false; u.am = true; } }
      // standing still: step up to an enemy you can see nearby, then walk back to your post
      let prey = null; if (!u.go || u.am) { let pd = R.chase; for (const e of L) if (e.team !== u.team && e.hp > 0 && e.seen[u.team]) { const d = hyp(e.x - u.x, e.y - u.y); if (d < pd && (u.go || hyp(e.x - u.gx - 0.5, e.y - u.gy - 0.5) < R.chase + 0.8)) { pd = d; prey = e; } } if (!u.go && !prey && hyp(u.gx + 0.5 - u.x, u.gy + 0.5 - u.y) > 0.6) { u.go = true; u.am = true; } }
      const way = u.go ? next(field(u.gx, u.gy), Math.floor(u.x), Math.floor(u.y), u.team) : null, [tx, ty] = way ? this.wp(u, way) : [u.gx + 0.5, u.gy + 0.5], dir = atan2(ty - u.y, tx - u.x);
      // who to shoot: keep the current target, else the nearest. Moving units fight whatever is in front of them; sent away, they do not turn round
      const calm = u.go && !u.am; let foe = mk, fd = 1e9; if (!mk && !toB && !calm) for (const e of L) if (e.team !== u.team && e.hp > 0) { const d = hyp(e.x - u.x, e.y - u.y); if (d > R.range) continue;
                const s = d - (u.foe === e.id ? 0.5 : 0) - (this.types ? (mult(u.type, e.type) - 1) * 0.5 : 0); if (s < fd) { fd = s; foe = e; } }
      const B = this.base[1 - u.team]; let atB = toB; if (!mk && !toB && (!foe || u.raid) && hyp(B.x - u.x, B.y - u.y) < R.range + 0.35 && (!calm || u.raid)) atB = true; if (atB) foe = null; // sent at the base: hit the base, whoever is shooting
      const tgt = foe || (atB ? B : null); u.foe = foe ? foe.id : null; u.atB = atB; const want = tgt ? atan2(tgt.y - u.y, tgt.x - u.x) : u.go ? dir : u.face, da = ((want - u.face + Math.PI) % 6.28318 + 6.28318) % 6.28318 - Math.PI; u.face += Math.max(-5 * dt, Math.min(5 * dt, da));
      if (tgt) { u.moving = false; u.gave = foe || atB ? this.t : u.gave; if (u.cd <= 0 && Math.abs(da) < 0.6) { u.cd = R.rate * (0.94 + this.rnd() * 0.12); u.atkT = this.t; const D = R.dmg * R.rate; this.ev.push({ k: 'shot', u, e: tgt }); if (foe) this.hurt(foe, D, u, mult(u.type, foe.type), angle(atan2(u.y - foe.y, u.x - foe.x), foe.face) > R.arc); else this.hurtBase(1 - u.team, D, u); if (this.over) return; } continue; }
      if (prey) { const n = next(field(Math.floor(prey.x), Math.floor(prey.y)), Math.floor(u.x), Math.floor(u.y), u.team), [x, y] = n ? this.wp(u, n) : [prey.x, prey.y], d = hyp(x - u.x, y - u.y) || 1; u.moving = true; u.hx = (x - u.x) / d; u.hy = (y - u.y) / d; this.move(u, ((x - u.x) / d) * R.speed * dt, ((y - u.y) / d) * R.speed * dt); continue; }
      u.moving = u.go; if (u.go) { const d = hyp(tx - u.x, ty - u.y), s = R.speed * (u.run > this.t ? R.runBoost : 1) * dt; if (!way && d < 0.08) { u.go = u.moving = false; } else { u.hx = (tx - u.x) / (d || 1); u.hy = (ty - u.y) / (d || 1); } if (u.go) this.move(u, ((tx - u.x) / (d || 1)) * Math.min(s, d), ((ty - u.y) / (d || 1)) * Math.min(s, d)); }
    }
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy) || 0.01, m = a.team === b.team ? 0.8 : 0.95; if (d < m) { const p = (m - d) * 0.5 * Math.min(1, dt * 9), side = d < 0.05 ? (a.id % 2 ? 1 : -1) : 0; this.move(a, (-dx / d) * p - side * p, (-dy / d) * p); this.move(b, (dx / d) * p + side * p, (dy / d) * p);
      if (a.team === b.team && a.hx * b.hx + a.hy * b.hy < 0.5) { const k = R.speed * dt * 0.7; if (a.hx * dx + a.hy * dy > 0) this.move(a, -a.hy * k, a.hx * k); if (-(b.hx * dx + b.hy * dy) > 0) this.move(b, -b.hy * k, b.hx * k); } } } // an ally in the way: step to your right, as people do in a corridor
    this.units = this.units.filter((u) => u.hp > 0 || this.t - u.diedT < 0.6); this.see();
  }
  // the point to walk to on the way to tile n. A jump to a portal's twin walks onto the portal first, then comes out the other side
  wp(u, n) {
    const cx = Math.floor(u.x), cy = Math.floor(u.y); if (Math.abs(n[0] - cx) < 2 && Math.abs(n[1] - cy) < 2) return [n[0] + 0.5, n[1] + 0.5];
    if (hyp(cx + 0.5 - u.x, cy + 0.5 - u.y) < 0.2) { this.ev.push({ k: 'warp', u, x: cx + 0.5, y: cy + 0.5 }); u.x = n[0] + 0.5; u.y = n[1] + 0.5; u.px0 = u.x; u.py0 = u.y; return [u.x, u.y]; }
    return [cx + 0.5, cy + 0.5];
  }
  move(u, dx, dy) { const r = 0.3, free = (x, y) => !solid(Math.floor(x - r), Math.floor(y - r)) && !solid(Math.floor(x + r), Math.floor(y - r)) && !solid(Math.floor(x - r), Math.floor(y + r)) && !solid(Math.floor(x + r), Math.floor(y + r)); if (free(u.x + dx, u.y) || !free(u.x, u.y)) u.x += dx; if (free(u.x, u.y + dy) || !free(u.x, u.y)) u.y += dy; u.x = Math.max(r, Math.min(W - r, u.x)); u.y = Math.max(r, Math.min(H - r, u.y)); }
}
