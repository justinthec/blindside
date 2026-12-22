// The rules, no drawing. Tile (x, y) has its centre at (x + .5, y + .5). Maps come from maps.js in several sizes; W, H, the walls and the
// objectives below always describe the map in play. Maps look the same from both sides (turned half round). Bases never move.
import { MAPS } from './maps.js';
export { MAPS };
export const mapOf = (gid) => [...String(gid)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7) % MAPS.length; // a friend match's map comes from its id
export const MAP = []; // the map in play, changed in place by useMap, so everything that imported it sees the new one
export let W = 9, H = 14, BR = 0.5; // BR: half the width of a base
export const TYPES = ['blade', 'cannon', 'shield']; // red beats green, green beats blue, blue beats red
export const BEATS = { blade: 'cannon', cannon: 'shield', shield: 'blade' }, LOSES = { cannon: 'blade', shield: 'cannon', blade: 'shield' };
export const R = {
  start: 3, cap: 6, build: 9, hp: 100, dmg: 18, rate: 0.8, range: 1.55, sight: 2.7, chase: 2.6, speed: 0.95, back: 2, arc: 1.6, good: 2, bad: 0.5,
  hearts: 3, heart: 40, gun: 0, gunRange: 2.3, baseSight: 3.4, heal: 15, healR: 3.4, healWait: 2, refill: 2, raze: 2, techCost: 1.5, hot: 0.2, hots: 4, work: 0.25, workCost: 16.5, watch: 0.25, calm: 3, towerSight: 3.3, take: 1.6, late: 150, every: 30, stop: 270,
  takeR: 0.9, gunR: 2.6, gunDmg: 16, threat: 3.2, mine: 0.35, door: 14, bog: 0.55, spring: 12, up: 1.35, down: 0.6, climb: 0.5, // reach of eyes, mines and gun towers; terrain
  form: 1.6, runBoost: 1.15, runT: 1, runCd: 5, drain: 1, // group shape kept up to this radius; a short burst of speed when running from a fight; late on, towers wear the other base down (hp a second)
};
export const BASES = [{ x: 4.5, y: 12.5 }, { x: 4.5, y: 1.5 }], TOWERS = [];
const fields = new Map(); // one distance field per destination tile, for the map in play
export const PORT = new Map(); // portal tile -> its twin, for the map in play
let SOL, LV, CUR = -1, OPEN = -1; // solid tiles; levels (0 low, 1 high, 2 ramp); which map; which gates are open
export function useMap(i) {
  const m = MAPS[i] || MAPS[0]; CUR = MAPS[i] ? i : 0; W = m.w; H = m.h; BR = W % 2 ? (W > 20 ? 1.5 : 0.5) : 1; MAP.length = 0; MAP.push(...m.rows); Object.assign(BASES[0], { x: W / 2, y: H - BR - 1 }); Object.assign(BASES[1], { x: W / 2, y: BR + 1 });
  TOWERS.length = 0; for (const [x, y, k] of m.towers) TOWERS.push({ x, y, k }); PORT.clear(); for (const [[a, b], [c, d]] of m.portals) { PORT.set(b * W + a, [c, d]); PORT.set(d * W + c, [a, b]); }
  LV = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) LV[y * W + x] = MAP[y][x] === 'h' ? 1 : MAP[y][x] === 'r' ? 2 : 0; OPEN = -1; gates(0);
}
function gates(p) { if (OPEN === p) return; OPEN = p; SOL = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = MAP[y][x]; SOL[y * W + x] = c === '#' || c === (p ? 'B' : 'A') || BASES.some((b) => Math.abs(x + 0.5 - b.x) < BR && Math.abs(y + 0.5 - b.y) < BR) ? 1 : 0; } fields.clear(); } // p = 0: B is open, A is shut
export const shut = (c) => c === (OPEN ? 'B' : 'A');
// Two linked devices run their own copy of a match, so every result must have the same bits in every browser. Browsers disagree on the
// last digits of Math.atan2 and Math.hypot; these use only + - * / and sqrt, which are exact everywhere.
const TAU = 6.283185307179586, QT = 1.5707963267948966;
const at1 = (x) => { let k = 0; const s = x < 0; if (s) x = -x; if (x > 0.4142135623730951) { x = (x - 1) / (x + 1); k = TAU / 8; } const q = x * x; let r = 0; for (let n = 25; n >= 1; n -= 2) r = 1 / n - q * r; r = r * x + k; return s ? -r : r; };
export const atan2 = (y, x) => { if (x === 0 && y === 0) return 0; const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y; let r = ay <= ax ? at1(ay / ax) : QT - at1(ax / ay); if (x < 0) r = TAU / 2 - r; return y < 0 ? -r : r; };
export const hyp = (x, y) => Math.sqrt(x * x + y * y);
const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
export const wall = (x, y) => !inB(x, y) || MAP[y][x] === '#', solid = (x, y) => !inB(x, y) || SOL[y * W + x] === 1;
const climb = (x, y, a, b) => { const p = LV[y * W + x], q = LV[b * W + a]; return p === q || p === 2 || q === 2; }; // up or down only by a ramp
const step1 = (x, y, a, b) => !solid(a, b) && climb(x, y, a, b) && (x === a || y === b || (!solid(a, y) && !solid(x, b) && climb(x, y, a, y) && climb(x, y, x, b) && climb(a, y, a, b) && climb(x, b, a, b))); // from a tile to one next to it
export const tile = (x, y) => (inB(x, y) ? MAP[y][x] : '#'), NEAR = 1.3; // how close you must be to see into grass or up onto high ground
export const mult = (a, b) => (!a || !b || a === b ? 1 : BEATS[a] === b ? R.good : R.bad);
export const angle = (a, b) => Math.abs(((a - b + Math.PI) % 6.28318 + 6.28318) % 6.28318 - Math.PI);

export function field(tx, ty) {
  const key = ty * W + tx; let f = fields.get(key); if (f) return f; if (fields.size > 900) fields.clear(); f = new Float32Array(W * H).fill(1e9); const B = Array.from({ length: 3 * (W + H) + 8 }, () => []); let lo = 0; const put = (d, x, y) => { f[y * W + x] = d; const k = Math.floor(d * 2); while (B.length <= k) B.push([]); B[k].push(y * W + x, d); };
  put(0, tx, ty); for (const b of BASES) if (Math.abs(tx + 0.5 - b.x) < BR && Math.abs(ty + 0.5 - b.y) < BR) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.abs(x + 0.5 - b.x) < BR && Math.abs(y + 0.5 - b.y) < BR) put(0, x, y); // all of a base counts as there
  for (; lo < B.length; lo++) for (let i = 0; i < B[lo].length; i += 2) { const k = B[lo][i], d = B[lo][i + 1]; if (d > f[k] + 1e-4) continue; const x = k % W, y = (k - x) / W;
    for (let dx = -1; dx < 2; dx++) for (let dy = -1; dy < 2; dy++) { if (!dx && !dy) continue; const a = x + dx, b = y + dy; if (solid(a, b) || (!solid(x, y) && !step1(x, y, a, b)) || (solid(x, y) && dx && dy)) continue; const n = d + (dx && dy ? 1.414 : 1) * (MAP[b][a] === 'w' ? 1.8 : 1); if (n < f[b * W + a] - 1e-6) put(n, a, b); }
    const pp = PORT.get(k); if (pp && d + 1 < f[pp[1] * W + pp[0]] - 1e-6) put(d + 1, pp[0], pp[1]); }
  fields.set(key, f); return f;
}
export const pathLen = (x, y, tx, ty) => field(tx, ty)[Math.floor(y) * W + Math.floor(x)];
export function route(x, y, tx, ty, top = 0) { const f = field(tx, ty), out = [[x, y]]; let a = Math.floor(x), b = Math.floor(y); for (let n = 0; n < 200 && (a !== tx || b !== ty); n++) { const s = next(f, a, b, top); if (!s) break; [a, b] = s; out.push([a + 0.5, b + 0.5]); } return out; }
// the top side looks at neighbours in the mirrored order, so equal choices break the same way for both sides (the map is the same turned round)
function next(f, x, y, top) { let best = null, bd = f[y * W + x]; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const dx = top ? -i : i, dy = top ? -j : j; const a = x + dx, b = y + dy; if ((!dx && !dy) || !inB(a, b) || !(solid(x, y) ? !solid(a, b) : step1(x, y, a, b))) continue; const d = f[b * W + a] + (dx && dy ? 0.02 : 0); if (d < bd) { bd = d; best = [a, b]; } } const pp = PORT.get(y * W + x); if (pp && f[pp[1] * W + pp[0]] + 0.5 < bd) best = pp; return best; }

// Modes: 0 one unit, 1 counters, 2 openings (choose army, economy or tech, unseen), 3 secrets (pick hidden cards)
export const TECH = { long: { name: 'Long guns', does: 'All your units shoot 18% further', cost: 26 }, armour: { name: 'Armour', does: 'All your units have 35% more health', cost: 26 }, swift: { name: 'Swift', does: 'All your units move 30% faster', cost: 20 } };
export const CARDS = {
  raid: { name: 'Raiders', does: '2 extra units right now, and room for them', on: 'army' }, boom: { name: 'Boom', does: 'Your base builds 40% faster from now on', on: 'base' }, long: { name: 'Long guns', does: 'Your units shoot 12% further', on: 'army' },
  armour: { name: 'Armour', does: 'Your units have 20% more health', on: 'army' }, swift: { name: 'Swift', does: 'Your units move 35% faster', on: 'army' }, ghost: { name: 'Ghosts', does: 'Your units can’t be seen until they shoot or get very close, and move 15% faster', on: 'army' },
  scope: { name: 'Eagle eyes', does: 'See 50% further, shoot 8% further, and see every card they pick', on: 'army' }, turret: { name: 'Base guns', does: 'Your base shoots anyone attacking it', on: 'base' }, medic: { name: 'Medics', does: 'Your units heal anywhere, once out of a fight', on: 'army' },
};
export const DEAL = [4, 50, 100], PICK = 14; // when cards are dealt, and seconds to choose
export class Game {
  constructor(mode = 0, seed = 1, rules, map = 0) {
    this.map = MAPS[map] ? map : 0; useMap(this.map); this.mode = mode === true ? 1 : +mode || 0;
    this.R = { ...R, ...MAPS[this.map].rules, ...rules }; if (this.mode === 2) { this.R.cap = Math.round(this.R.cap * 1.5); this.R.start = Math.max(2, Math.round(this.R.start * 0.5)); } /* a small start, so the first choices matter */ this.types = this.mode === 1; this.s = seed >>> 0 || 1; this.t = 0; this.units = []; this.ev = []; this.over = null; this.id = 1;
    this.mod = [0, 1].map(() => ({ range: 1, hp: 1, speed: 1, sight: 1, build: 1, cap: 0, gun: 0, ghost: false, medic: false }));
    this.base = BASES.map((b) => ({ ...b, hp: this.R.hearts * this.R.heart, calm: 0, gt: 0, build: 0, next: 'blade', last: null, run: 0, focus: 'army', workers: 0, prog: { army: 0, eco: 0, long: 0, armour: 0, swift: 0 }, tech: [], cards: [], known: [], saw: null }));
    if (this.types) this.base[0].next = this.base[1].next = TYPES[Math.floor(this.rnd() * 3)]; // both start on the same colour, picked by chance
    this.towers = TOWERS.map((t) => ({ ...t, own: -1, p: 0, by: -1, cd: 0 })); this.deck = null;
    if (this.mode === 3) { const k = Object.keys(CARDS); this.deck = []; while (k.length) this.deck.push(k.splice(Math.floor(this.rnd() * k.length), 1)[0]); this.deal = null; }
    this.mem = [[], []]; // what each side last saw
    for (const t of [0, 1]) for (let i = 0; i < this.R.start; i++) this.spawn(t, this.types ? TYPES[i % 3] : null, i);
    this.ev.length = 0; this.see();
  }
  sync() { if (CUR !== this.map) useMap(this.map); if (MAPS[this.map].doors) gates(Math.floor(this.t / this.R.door) % 2); } // the walls are shared by every match in this page: make them this match's
  cap(t) { return this.R.cap + this.mod[t].cap; }
  mines(t) { return this.towers.filter((w) => w.k === 'mine' && w.own === t).length; }
  rate(t) { return (1 + this.R.mine * this.mines(t)) * this.mod[t].build * (this.mode === 2 ? 1 + this.R.work * this.base[t].workers : 1) * (this.types ? 1 + this.R.hot * this.heat(t) : 1); } // how fast a base works
  high(u) { return LV[Math.floor(u.y) * W + Math.floor(u.x)] === 1; }
  reach(u, e) { return this.R.range * this.mod[u.team].range * (this.high(u) && !this.high(e) ? this.R.up : 1); } // from high ground you shoot further
  pace(u) { return this.R.speed * this.mod[u.team].speed * ({ w: this.R.bog, r: this.R.climb }[MAP[Math.floor(u.y)][Math.floor(u.x)]] || 1); }
  // Counters: a base makes one colour until you change it, and gets faster the longer it stays on it. So picking a side pays, and so does seeing
  // what they picked. A change of colour starts again from the bottom
  heat(t) { const b = this.base[t]; return b.next === b.last ? Math.min(this.R.hots, Math.floor(b.run / Math.max(1, this.R.cap / 6))) : 0; }
  nextType(t) { return this.types ? this.base[t].next : null; }
  make(t, k) { if (TYPES.includes(k)) this.base[t].next = k; }
  focus2(t, f) { const b = this.base[t]; if (this.mode !== 2 || !(f in b.prog) || b.tech.includes(f) || (f === 'eco' && b.workers >= 4)) return false; b.focus = f; return true; }
  card(t, i) { const d = this.deal; if (!d || !d.cards[i] || d.pick[t] !== null) return false; d.pick[t] = i; this.ev.push({ k: 'chose', team: t }); return true; }
  learn(t, c) { const o = this.base[1 - t]; if (o.known.includes(c)) return; o.known.push(c); this.ev.push({ k: 'learn', team: t, what: c }); } // side t finds out what the other side has
  gain(t, k) { // a tech or a card takes effect
    const m = this.mod[t], c = this.mode === 3; if (k === 'long') m.range *= c ? 1.12 : 1.18; else if (k === 'swift') m.speed *= c ? 1.35 : 1.3; else if (k === 'boom') m.build *= 1.4; else if (k === 'scope') { m.sight *= 1.5; m.range *= 1.08; } else if (k === 'ghost') { m.ghost = true; m.speed *= 1.15; } else if (k === 'turret') m.gun = 1; else if (k === 'medic') m.medic = true;
    else if (k === 'armour') { const f = c ? 1.2 : 1.35; m.hp *= f; for (const u of this.alive(t)) { u.hp *= f; u.max *= f; } } else if (k === 'raid') { const n = Math.max(2, Math.round(this.R.cap / 3)); m.cap += n; for (let i = 0; i < n; i++) this.spawn(t, this.nextType(t)); }
    this.ev.push({ k: 'gain', team: t, what: k });
  }
  rnd() { let t = (this.s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  alive(t) { return this.units.filter((u) => u.team === t && u.hp > 0); }
  hearts(t) { return Math.max(0, Math.ceil(this.base[t].hp / this.R.heart - 1e-6)); }
  spawn(team, type) {
    const b = this.base[team], f = team ? 1 : -1, u = { id: this.id++, team, type, hp: this.R.hp * this.mod[team].hp, max: this.R.hp * this.mod[team].hp, x: b.x, y: b.y + f * (BR + 0.5), face: f * 1.5708, gx: 0, gy: 0, go: false, foe: null, cd: 0.3, born: this.t, hurtT: -9, atkT: -9, stun: 0, seen: [false, false] };
    u.seen[team] = true; this.units.push(u); this.order([u], b.x, b.y + f * (BR + 1.5), true); this.ev.push({ k: 'spawn', u }); return u;
  }
  // the open tile nearest a point that this unit can walk to
  ground(u, x, y) { const fl = (v) => (u.team ? Math.ceil(v) - 1 : Math.floor(v)), tx = Math.max(0, Math.min(W - 1, fl(x))), ty = Math.max(0, Math.min(H - 1, fl(y))), f = field(Math.floor(u.x), Math.floor(u.y)); if (!SOL[ty * W + tx] && f[ty * W + tx] < 1e8) return [tx, ty]; let best = [tx, ty], bd = 1e9; for (let j = 0; j < W * H; j++) { const i = u.team ? W * H - 1 - j : j; if (SOL[i] || f[i] > 1e8) continue; const a = i % W, b = (i - a) / W, d = hyp(a + 0.5 - x, b + 0.5 - y) + f[i] * 1e-4; if (d < bd) { bd = d; best = [a, b]; } } return best; }
  // one unit, or a few round a base: free tiles near a point, nearest first
  near(us, x, y) {
    const [tx, ty] = this.ground(us[0], x, y), top = us[0].team, f = field(tx, ty), taken = new Set(), c = []; for (const u of this.units) if (u.hp > 0 && u.team === top && !us.includes(u)) taken.add(u.gy * W + u.gx);
    for (let j = 0; j < W * H; j++) { const i = top ? W * H - 1 - j : j; if (SOL[i] || f[i] > 4.5) continue; const a = i % W, b = (i - a) / W; c.push([hyp(a + 0.5 - x, b + 0.5 - y) + (taken.has(i) ? 50 : 0) + hyp(a - tx, b - ty) * 0.2, a, b]); } c.sort((p, q) => p[0] - q[0]);
    const left = [...us], out = []; for (const q of c.slice(0, us.length)) { let b = left[0]; for (const u of left) if (hyp(u.x - q[1], u.y - q[2]) < hyp(b.x - q[1], b.y - q[2])) b = u; left.splice(left.indexOf(b), 1); out.push([b, q[1], q[2]]); } for (const b of left) out.push([b, tx, ty]); return out;
  }
  // where each unit of a group ends up: [[unit, tile x, tile y], ...]. A group keeps its shape, so it arrives side by side instead of
  // strung out in a line, and a loose group pulls together a little
  plan(us, x, y) {
    us = us.filter((u) => u.hp > 0); if (!us.length) return [];
    const E = this.base[1 - us[0].team], raid = hyp(E.x - x, E.y - y) < BR + 0.8;
    if ((us.length < 2 && !raid) || (raid && us.length < 9)) return this.near(us, x, y);
    const n = us.length, form = Math.max(this.R.form, Math.sqrt(n) * 0.62), [tx, ty] = this.ground(us[0], x, y), f = field(tx, ty), taken = new Set(), lim = 4.5 + Math.max(0, Math.sqrt(n) - 2.5) * 1.3;
    for (const u of this.units) if (u.hp > 0 && u.team === us[0].team && !us.includes(u)) taken.add(u.gy * W + u.gx);
    let cx = 0, cy = 0; for (const u of us) { cx += u.x; cy += u.y; } cx /= n; cy /= n;
    let r = 0; for (const u of us) r = Math.max(r, hyp(u.x - cx, u.y - cy)); const k = r > form ? form / r : 1, spots = [], used = new Set(), out = [];
    for (let j = 0; j < W * H; j++) { const i = us[0].team ? W * H - 1 - j : j; if (SOL[i] || f[i] > lim) continue; spots.push([i, (i % W) + 0.5, (i - (i % W)) / W + 0.5, (taken.has(i) ? 50 : 0) + f[i] * 0.05]); }
    for (const u of [...us].sort((a, b) => a.id - b.id)) {
      const wx = x + (u.x - cx) * k, wy = y + (u.y - cy) * k; let best = null, bd = 1e9;
      for (const q of spots) { if (used.has(q[0])) continue; const d = hyp(q[1] - wx, q[2] - wy) + q[3]; if (d < bd) { bd = d; best = q; } }
      const i = best ? best[0] : ty * W + tx; used.add(i); out.push([u, i % W, (i - (i % W)) / W]);
    }
    return out;
  }
  // Is this order a retreat? It is when units with an enemy close by are sent away from it: further off than they are now, not towards it
  // or past it, and not into the arms of somebody else. A group retreats together, so one hurt unit's friends don't stop to fight
  fleeing(us, x, y) {
    us = us.filter((u) => u.hp > 0); if (!us.length) return false; const t = us[0].team, E = this.base[1 - t]; if (hyp(E.x - x, E.y - y) < BR + 0.8) return false; const THREAT = this.R.threat; let cx = 0, cy = 0; for (const u of us) { cx += u.x; cy += u.y; }
    const vx = x - cx / us.length, vy = y - cy / us.length, v = hyp(vx, vy); if (v < 0.3) return false; const seen = this.units.filter((e) => e.team !== t && e.hp > 0 && e.seen[t]); let any = false;
    for (const u of us) {
      const near = seen.filter((e) => hyp(e.x - u.x, e.y - u.y) < THREAT); if (!near.length) continue; let d0 = 1e9, d1 = 1e9, n = null;
      for (const e of near) { const d = hyp(e.x - u.x, e.y - u.y); if (d < d0) { d0 = d; n = e; } d1 = Math.min(d1, hyp(e.x - u.x - vx, e.y - u.y - vy)); }
      if (d1 < d0 + 0.3 || (vx * (n.x - u.x) + vy * (n.y - u.y)) / (v * (d0 || 1)) > 0.17 || seen.some((e) => !near.includes(e) && hyp(e.x - u.x - vx, e.y - u.y - vy) < this.R.range)) return false; any = true;
    }
    return any;
  }
  // am: attack-move, stopping to fight what they meet (unless it is a retreat). Otherwise a plain move: no fighting until they get there
  portal(x, y) { for (const [k] of PORT) { const a = k % W, b = (k - a) / W; if (hyp(a + 0.5 - x, b + 0.5 - y) < 0.8) return [a, b]; } return null; } // is this spot on a portal?
  twin(door) { const q = PORT.get(door[1] * W + door[0]); return [q[0] + 0.5, q[1] + 0.5]; }
  trip(u, gx, gy, door) { if (!door) return route(u.x, u.y, gx, gy, u.team); const q = PORT.get(door[1] * W + door[0]); return [...route(u.x, u.y, door[0], door[1], u.team), ...route(q[0] + 0.5, q[1] + 0.5, gx, gy, u.team)]; } // the way there, for drawing
  order(us, x, y, quiet, am = true) {
    us = us.filter((u) => u.hp > 0); if (!us.length || this.over) return; this.sync(); const door = quiet ? null : this.portal(x, y), out = door && PORT.get(door[1] * W + door[0]); const E = this.base[1 - us[0].team], raid = hyp(E.x - x, E.y - y) < BR + 0.8, flee = am && !quiet && this.fleeing(us, x, y); if (flee) am = false;
    if (out) { x = out[0] + 0.5; y = out[1] + 0.5; } // sent into a portal: gather round its twin
    for (const [b, gx, gy] of this.plan(us, x, y)) { const R = this.R; b.port = door;
      // running from a fight: a unit hurt or fighting a moment ago, sent away from its enemy, gets a short burst of speed
      if (R.runT && this.t - (b.runAt ?? -99) > R.runCd && (this.t - b.hurtT < 1.5 || b.foe)) { const e = this.units.find((q) => q.id === b.foe) || b.lastBy, w = next(field(gx, gy), Math.floor(b.x), Math.floor(b.y), b.team);
        if (e && w && angle(atan2(w[1] + 0.5 - b.y, w[0] + 0.5 - b.x), atan2(e.y - b.y, e.x - b.x)) > 1.75) { b.runAt = this.t; b.run = this.t + R.runT; this.ev.push({ k: 'dash', u: b }); } }
      b.mark = null; b.gx = gx; b.gy = gy; b.go = true; b.am = am; b.flee = flee; b.fleeT = this.t; b.ordT = this.t; b.raid = raid; }
    if (!quiet) this.ev.push({ k: 'order', team: us[0].team });
  }
  // focus fire: these units go after one enemy and shoot only it, until it dies or is lost in the dark
  focus(us, e) {
    us = us.filter((u) => u.hp > 0 && u.team !== e.team); if (!us.length || this.over || e.hp <= 0 || !e.seen[us[0].team]) return;
    for (const u of us) { u.mark = e.id; u.go = u.flee = false; u.port = null; u.raid = false; u.ordT = this.t; } this.ev.push({ k: 'order', team: us[0].team, focus: e });
  }
  focusBase(us) { us = us.filter((u) => u.hp > 0); if (!us.length || this.over) return; for (const u of us) { u.mark = -1; u.go = u.flee = false; u.port = null; u.raid = true; u.ordT = this.t; } this.ev.push({ k: 'order', team: us[0].team }); }
  eyes(t) { const hi = (x, y) => tile(Math.floor(x), Math.floor(y)) === 'h', e = this.alive(t).map((u) => [u.x, u.y, this.R.sight * this.mod[t].sight * (hi(u.x, u.y) ? this.R.up : 1), hi(u.x, u.y)]); e.push([this.base[t].x, this.base[t].y, this.R.baseSight, false]); for (const w of this.towers) if (w.own === t) e.push([w.x, w.y, w.k === 'eye' ? this.R.towerSight : this.R.sight, hi(w.x, w.y)]); return e; }
  lit(t, x, y) { const k = tile(Math.floor(x), Math.floor(y)); return this.E[t].some((e) => { const d = hyp(e[0] - x, e[1] - y); return d < e[2] && (d < NEAR || (k !== 'h' || e[3])); }); }
  see() {
    this.E = [this.eyes(0), this.eyes(1)];
    for (const u of this.units) if (u.hp > 0) { const o = 1 - u.team, was = u.seen[o]; u.seen[o] = (this.mod[u.team].ghost ? this.units.some((e) => e.team === o && e.hp > 0 && hyp(e.x - u.x, e.y - u.y) < NEAR) : this.lit(o, u.x, u.y)) || this.t - (u.gave ?? -9) < 1; const M = this.mem[o]; if (u.seen[o]) { const i = M.findIndex((m) => m.id === u.id); if (i >= 0) M.splice(i, 1); if (!was) this.ev.push({ k: 'spot', u }); } else if (was) M.push({ id: u.id, type: u.type, x: u.x, y: u.y, t: this.t, face: u.face }); }
    for (const t of [0, 1]) { const o = this.base[1 - t]; if (this.lit(t, o.x, o.y)) { o.saw = { t: this.t, workers: o.workers, focus: o.focus, tech: [...o.tech] }; for (const c of o.cards) if (CARDS[c].on === 'base') this.learn(t, c); } if ((o.cards.length || o.tech.length) && this.units.some((u) => u.team !== t && u.hp > 0 && u.seen[t])) { for (const c of o.cards) if (CARDS[c].on === 'army') this.learn(t, c); for (const c of o.tech) this.learn(t, c); } if (this.base[t].cards.includes('scope')) for (const c of o.cards) this.learn(t, c); }
    for (const t of [0, 1]) this.mem[t] = this.mem[t].filter((m) => this.t - m.t < 14 && !this.lit(t, m.x, m.y));
  }
  hurt(u, d, src, m, back) {
    u.hp -= d * m * (back ? this.R.back : 1); if (src && src.team !== undefined && !src.gun) u.lastBy = src; u.hurtT = this.t; this.ev.push({ k: 'hit', u, src, m, back });
    if (u.hp <= 0) { u.diedT = this.t; this.ev.push({ k: 'die', u, src }); }
  }
  hurtBase(t, d, src) {
    const b = this.base[t]; if (b.calm > 0 || this.over) return; const was = this.hearts(t); b.hp = Math.max(b.hp - d, (was - 1) * this.R.heart); b.hurtT = this.t; if (src) this.ev.push({ k: 'bhit', team: t, src }); if (b.hp > (was - 1) * this.R.heart + 1e-6) return;
    if (b.hp <= 0) { this.over = { w: 1 - t }; this.ev.push({ k: 'over', w: 1 - t }); return; }
    const help = Math.max(0, Math.min(this.R.refill, this.cap(t) - this.alive(t).length)); b.calm = this.R.calm; this.ev.push({ k: 'heart', team: t, n: help }); // a lost heart throws the attackers back and brings help
    for (const u of this.units) if (u.hp > 0 && u.team !== t) { const dx = u.x - b.x, dy = u.y - b.y, l = hyp(dx, dy) || 1; if (l < this.R.healR) { u.kx = (dx / l) * 5; u.ky = (dy / l) * 5; u.stun = 1; } }
    if (this.mode === 2) b.workers = Math.max(0, b.workers - this.R.raze); for (let i = 0; i < help; i++) this.spawn(t, this.nextType(t)); // in every mode, but never over the unit cap
  }
  step(dt) {
    if (this.over) return; const R = this.R; this.t += dt; this.sync(); if (MAPS[this.map].doors && OPEN !== this.gate) { if (this.gate !== undefined) this.ev.push({ k: 'gate' }); this.gate = OPEN; }
    if (this.mode === 3) { // hidden cards: the same three for both sides, taken in secret, taking effect together
      if (!this.deal && this.dealt === undefined) this.dealt = 0; if (!this.deal && this.dealt < DEAL.length && this.t >= DEAL[this.dealt]) { this.deal = { cards: this.deck.splice(0, 3), end: this.t + PICK, pick: [null, null] }; this.dealt++; this.ev.push({ k: 'deal' }); }
      const d = this.deal; if (d && (this.t >= d.end || (d.pick[0] !== null && d.pick[1] !== null))) { this.deal = null; for (const t of [0, 1]) { const c = d.cards[d.pick[t] ?? Math.floor(this.rnd() * 3)]; this.base[t].cards.push(c); this.gain(t, c); } this.ev.push({ k: 'dealt' }); }
    }
    for (const t of [0, 1]) { // each base builds by itself, at the same speed, up to the cap
      const b = this.base[t]; b.calm = Math.max(0, b.calm - dt); if (this.mode === 2 && b.focus !== 'army') { // openings: the base works on one thing at a time, and keeps what it has done if you switch
        const eco = b.focus === 'eco'; const raided = this.units.some((u) => u.hp > 0 && u.team !== t && hyp(u.x - b.x, u.y - b.y) < R.healR); b.prog[b.focus] += (dt * (raided ? 0.3 : 1) * this.rate(t)) / (eco ? R.workCost : (TECH[b.focus].cost * R.techCost)); if (b.prog[b.focus] >= 1) { b.prog[b.focus] = 0; if (eco) { b.workers++; this.ev.push({ k: 'worker', team: t }); if (b.workers >= 4) b.focus = 'army'; } else { b.tech.push(b.focus); this.gain(t, b.focus); b.focus = 'army'; } }
      } else if (this.alive(t).length < this.cap(t) && this.t < R.stop) { b.build += (dt / R.build) * this.rate(t); if (b.build >= 1) { b.build -= 1; const k = this.nextType(t); b.run = k === b.last ? b.run + 1 : 1; b.last = k; this.spawn(t, k); } }
      b.gt -= dt; let e = null; for (const u of this.units) if (u.hp > 0 && u.team !== t) { const d = hyp(u.x - b.x, u.y - b.y); if ((this.mod[t].gun || this.mode === 2) && d < R.gunR + 0.4 && (!e || d < hyp(e.x - b.x, e.y - b.y))) e = u; } if (e && b.gt <= 0) { b.gt = R.rate; b.shotT = this.t; this.ev.push({ k: 'gun', team: t, u: e }); this.hurt(e, (this.mode === 2 ? R.watch : 1.8) * R.gunDmg * Math.max(1, R.cap / 12), { x: b.x, y: b.y, team: t, gun: true }, 1, false); }
      for (const u of this.units) if (u.hp > 0 && u.team === t && hyp(u.x - b.x, u.y - b.y) < R.healR && this.t - u.hurtT > R.healWait) { if (u.hp < u.max) u.healT = this.t; u.hp = Math.min(u.max, u.hp + R.heal * dt); } // near home and out of the fight: mend
      for (const u of this.units) if (u.hp > 0 && u.team === t && u.hp < u.max && this.t - u.hurtT > 1.5) { const s = MAP[Math.floor(u.y)][Math.floor(u.x)] === 's' ? R.spring : this.mod[t].medic ? 9 : 0; if (s) { u.healT = this.t; u.hp = Math.min(u.max, u.hp + s * dt); } } // in a spring, or with medics
    }
    // late on, both bases lose a heart at a time until each has one left: the side behind is never out of it
    const n = this.t < R.late ? 0 : 1 + Math.floor((this.t - R.late) / R.every); if (n > (this.crumbled || 0)) { this.crumbled = n; let any = false; for (const b of this.base) { const h = Math.ceil(b.hp / R.heart - 1e-6); if (h > 1) { b.hp -= R.heart; any = true; } } if (any) this.ev.push({ k: 'crumble', last: this.hearts(0) === 1 && this.hearts(1) === 1 }); }
    if (this.t >= R.stop + 60) { const v = (t) => this.base[t].hp * 1000 + this.alive(t).reduce((n, u) => n + u.hp, 0), w = v(0) > v(1) ? 0 : v(1) > v(0) ? 1 : this.rnd() < 0.5 ? 0 : 1; this.over = { w }; this.ev.push({ k: 'over', w }); return; } // a match always ends: the healthier base wins
    if (R.drain && this.t >= R.late) { const o = [0, 1].map((t) => this.towers.filter((w) => w.own === t).length); if (o[0] !== o[1]) { this.hurtBase(o[0] > o[1] ? 1 : 0, R.drain * dt, null); if (this.over) return; } } // late on, holding more towers wears the other base down
    for (const w of this.towers) { const n = [0, 1].map((t) => this.alive(t).filter((u) => hyp(u.x - w.x, u.y - w.y) < R.takeR).length); for (const t of [0, 1]) if (n[t] && !n[1 - t] && w.own !== t) { if (w.by !== t) { w.by = t; w.p = 0; } w.p += dt / R.take; if (w.p >= 1) { w.own = t; w.p = 0; this.ev.push({ k: 'tower', team: t, w }); } } if (!n[0] && !n[1]) w.p = 0;
      if (w.k === 'gun' && w.own >= 0 && (w.cd -= dt) <= 0) { let e = null, bd = R.gunR; for (const u of this.units) if (u.hp > 0 && u.team !== w.own) { const d = hyp(u.x - w.x, u.y - w.y); if (d < bd) { bd = d; e = u; } } if (e) { w.cd = R.rate; w.shotT = this.t; this.ev.push({ k: 'zap', w, u: e }); this.hurt(e, R.gunDmg * Math.max(1, R.cap / 12), { x: w.x, y: w.y, team: w.own, gun: true }, 1, false); } } } // a gun tower fires for whoever holds it
    const L = this.units.filter((u) => u.hp > 0); this.flip = !this.flip; // every other step, go through the units the other way round, so no side always shoots first
    for (const u of this.flip ? [...L].reverse() : L) {
      u.cd -= dt; u.px0 = u.x; u.py0 = u.y; u.hx = u.hy = 0; if (u.kx || u.ky) { this.move(u, u.kx * dt, u.ky * dt); const k = Math.max(0, 1 - dt * 4); u.kx *= k; u.ky *= k; if (hyp(u.kx, u.ky) < 0.2) u.kx = u.ky = 0; } if (u.stun > 0) { u.stun -= dt; u.foe = null; u.moving = false; continue; }
      const toB = u.mark === -1; let mk = u.mark > 0 ? L.find((e) => e.id === u.mark && e.hp > 0 && e.seen[u.team]) : null; // mark -1: their base
      if (u.mark > 0 && !mk) { u.mark = null; u.gx = Math.max(0, Math.min(W - 1, Math.floor(u.x))); u.gy = Math.max(0, Math.min(H - 1, Math.floor(u.y))); } // gone: stay here
      const tg = toB ? this.base[1 - u.team] : mk;
      const V = this.pace(u), far = BR - 0.15; if (tg && hyp(tg.x - u.x, tg.y - u.y) > (toB ? R.range * this.mod[u.team].range + far : this.reach(u, tg))) { // walk up to the marked enemy or base, ignoring the rest
        const n = next(field(Math.floor(tg.x), Math.floor(tg.y)), Math.floor(u.x), Math.floor(u.y), u.team), [x, y] = n ? this.wp(u, n) : [tg.x, tg.y], d = hyp(x - u.x, y - u.y) || 1, a = atan2(y - u.y, x - u.x), da = ((a - u.face + Math.PI) % 6.28318 + 6.28318) % 6.28318 - Math.PI;
        u.face += Math.max(-5 * dt, Math.min(5 * dt, da)); u.foe = null; u.atB = false; u.moving = true; u.hx = (x - u.x) / d; u.hy = (y - u.y) / d; this.move(u, ((x - u.x) / d) * V * dt, ((y - u.y) / d) * V * dt); continue;
      }
      if (u.flee) { // a retreat lasts until it arrives, or until nobody has been close for a moment. Then it is an ordinary attack-move again
        if (!u.go) u.flee = false; else if (L.some((e) => e.team !== u.team && e.hp > 0 && e.seen[u.team] && hyp(e.x - u.x, e.y - u.y) < R.threat + 0.2)) u.fleeT = this.t; else if (this.t - u.fleeT > 1.2) { u.flee = false; u.am = true; } }
      // standing still: step up to an enemy you can see nearby, then walk back to your post. A unit holding high ground never comes down for one
      let prey = null; const perch = !u.go && this.high(u); if (!u.go || u.am) { let pd = R.chase; for (const e of L) if (e.team !== u.team && e.hp > 0 && e.seen[u.team] && !(perch && !this.high(e))) { const d = hyp(e.x - u.x, e.y - u.y); if (d < pd && (u.go || hyp(e.x - u.gx - 0.5, e.y - u.gy - 0.5) < R.chase * 1.3)) { pd = d; prey = e; } } if (!u.go && !prey && hyp(u.gx + 0.5 - u.x, u.gy + 0.5 - u.y) > 0.6) { u.go = true; u.am = true; } }
      if (u.go && u.port) { const [px, py] = u.port; if (hyp(px + 0.5 - u.x, py + 0.5 - u.y) < 0.35) { const q = PORT.get(py * W + px); this.ev.push({ k: 'warp', u, x: px + 0.5, y: py + 0.5 }); u.x = q[0] + 0.5; u.y = q[1] + 0.5; u.px0 = u.x; u.py0 = u.y; u.port = null; } } // sent into a portal: through it
      const gx = u.port ? u.port[0] : u.gx, gy = u.port ? u.port[1] : u.gy, way = u.go ? next(field(gx, gy), Math.floor(u.x), Math.floor(u.y), u.team) : null, [tx, ty] = way ? this.wp(u, way) : [gx + 0.5, gy + 0.5], dir = atan2(ty - u.y, tx - u.x);
      // who to shoot: keep the current target, else the nearest. Moving units fight whatever is in front of them; sent away, they do not turn round
      const calm = u.go && !u.am; let foe = mk, fd = 1e9; if (!mk && !toB && !calm) for (const e of L) if (e.team !== u.team && e.hp > 0) { const d = hyp(e.x - u.x, e.y - u.y); if (d > this.reach(u, e)) continue;
                const s = d - (u.foe === e.id ? 0.5 : 0) - (this.types ? (mult(u.type, e.type) - 1) * 0.5 : 0); if (s < fd) { fd = s; foe = e; } }
      const B = this.base[1 - u.team]; let atB = toB; if (!mk && !toB && (!foe || u.raid) && hyp(B.x - u.x, B.y - u.y) < R.range * this.mod[u.team].range + far && (!calm || u.raid)) atB = true; if (atB) foe = null; // sent at the base: hit the base, whoever is shooting
      const tgt = foe || (atB ? B : null); u.foe = foe ? foe.id : null; u.atB = atB; const want = tgt ? atan2(tgt.y - u.y, tgt.x - u.x) : u.go ? dir : u.face, da = ((want - u.face + Math.PI) % 6.28318 + 6.28318) % 6.28318 - Math.PI; u.face += Math.max(-5 * dt, Math.min(5 * dt, da));
      if (tgt) { u.moving = false; u.gave = foe || atB ? this.t : u.gave; if (u.cd <= 0 && Math.abs(da) < 0.6) { u.cd = R.rate * (0.94 + this.rnd() * 0.12); u.atkT = this.t; const D = R.dmg * R.rate; this.ev.push({ k: 'shot', u, e: tgt }); if (foe) this.hurt(foe, D * (this.high(foe) && !this.high(u) ? R.down : 1), u, mult(u.type, foe.type), angle(atan2(u.y - foe.y, u.x - foe.x), foe.face) > R.arc); else this.hurtBase(1 - u.team, D, u); if (this.over) return; } continue; }
      if (prey) { const n = next(field(Math.floor(prey.x), Math.floor(prey.y)), Math.floor(u.x), Math.floor(u.y), u.team), [x, y] = n ? this.wp(u, n) : [prey.x, prey.y], d = hyp(x - u.x, y - u.y) || 1; u.moving = true; u.hx = (x - u.x) / d; u.hy = (y - u.y) / d; this.move(u, ((x - u.x) / d) * V * dt, ((y - u.y) / d) * V * dt); continue; }
      u.moving = u.go; if (u.go) { const d = hyp(tx - u.x, ty - u.y), s = V * (u.run > this.t ? R.runBoost : 1) * dt; if (!way && !u.port && d < 0.08) { u.go = u.moving = false; } else { u.hx = (tx - u.x) / (d || 1); u.hy = (ty - u.y) / (d || 1); } if (u.go) this.move(u, ((tx - u.x) / (d || 1)) * Math.min(s, d), ((ty - u.y) / (d || 1)) * Math.min(s, d)); }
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
  move(u, dx, dy) {
    const r = 0.3, free = (x, y) => !solid(Math.floor(x - r), Math.floor(y - r)) && !solid(Math.floor(x + r), Math.floor(y - r)) && !solid(Math.floor(x - r), Math.floor(y + r)) && !solid(Math.floor(x + r), Math.floor(y + r)), cx = Math.floor(u.x), cy = Math.floor(u.y), up = (x, y) => { const a = Math.floor(x), b = Math.floor(y); return !inB(a, b) || climb(Math.floor(u.x), Math.floor(u.y), a, b); }; // cliffs stop you, except at a ramp
    if (up(u.x + dx, u.y) && (free(u.x + dx, u.y) || !free(u.x, u.y))) u.x += dx; if (up(u.x, u.y + dy) && (free(u.x, u.y + dy) || !free(u.x, u.y))) u.y += dy; u.x = Math.max(r, Math.min(W - r, u.x)); u.y = Math.max(r, Math.min(H - r, u.y));
    if (SOL[Math.floor(u.y) * W + Math.floor(u.x)] && !SOL[cy * W + cx]) { u.x = cx + 0.5; u.y = cy + 0.5; }
  }
}
