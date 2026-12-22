// What a map asks of you, in numbers.   node mapstat.mjs [games] [map,map,...]
//  roads   ways across worth taking (no more than 30% longer than the shortest)     wide  units that fit abreast at the tightest point between the bases
//  room    average clear space round a tile, in tiles                               guard share of the roads one group can watch from the best single spot
//  switch  seconds to change road at the middle        cross  seconds from base to base
//  plans   how many plans are worth mixing (1 = one plan always wins)               read  how much better you do when you know their plan (0 = it never matters)
//  split   share of the time an army is in two or more places    spots  fights spread over this many places    trips  hearts taken per match    swing  lead changes
import { Game, MAPS, W, H, BR, BASES, field, useMap, wall } from './sim.js'; import { Bot } from './bot.js';
const hyp = Math.hypot, N = +(process.argv[2] ?? 24), pickM = process.argv[3] ? process.argv[3].split(',').map(Number) : MAPS.map((_, i) => i);
const PLAN = { mid: { route: 1, two: false }, side: { route: 'side', two: false }, split: { two: true, route: 0 }, rush: { mass: 2, towers: false, route: 'side', two: false }, wait: { mass: 6, timing: true, guard: 3, route: 1, two: false } }, P = Object.keys(PLAN);
function shape(i) {
  useMap(i); const R = { sight: 2.7, speed: 0.95, chase: 2.6, ...MAPS[i].rules }, A = BASES[0], B = BASES[1], f = [A, B].map((b) => field(Math.floor(b.x), Math.floor(b.y))), at = (q, x, y) => q[y * W + x], ok = (x, y) => x >= 0 && y >= 0 && x < W && y < H && at(f[0], x, y) < 1e8;
  let best = 1e9; const tot = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ok(x, y)) { const d = at(f[0], x, y) + at(f[1], x, y); tot.push([d, x, y]); best = Math.min(best, d); }
  // roads: separate runs of good tiles on each row of the middle third; the most there are on any row
  const good = (x, y) => ok(x, y) && at(f[0], x, y) + at(f[1], x, y) <= best * 1.3; let roads = 0; for (let y = Math.floor(H * 0.3); y < H * 0.7; y++) { let n = 0, on = false; for (let x = 0; x < W; x++) { const q = good(x, y); if (q && !on) n++; on = q; } roads = Math.max(roads, n); }
  // tightest point: max flow of tiles from base to base (one unit a tile)
  const id = (x, y) => y * W + x, cap = new Map(), key = (a, b) => a * 1e5 + b, add = (a, b, c) => { cap.set(key(a, b), (cap.get(key(a, b)) || 0) + c); if (!cap.has(key(b, a))) cap.set(key(b, a), 0); (adj[a] ||= new Set()).add(b); (adj[b] ||= new Set()).add(a); }, adj = {}, S = 2 * W * H, T = S + 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ok(x, y)) { const k = id(x, y); add(2 * k, 2 * k + 1, 1); if (hyp(x + 0.5 - A.x, y + 0.5 - A.y) < BR + 4) add(S, 2 * k, 99); if (hyp(x + 0.5 - B.x, y + 0.5 - B.y) < BR + 4) add(2 * k + 1, T, 99); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (ok(x + a, y + b)) add(2 * k + 1, 2 * id(x + a, y + b), 99); }
  let wide = 0; for (;;) { const from = new Map([[S, -1]]), q = [S]; for (const a of q) { if (a === T) break; for (const b of adj[a] || []) if (!from.has(b) && cap.get(key(a, b)) > 0) { from.set(b, a); q.push(b); } } if (!from.has(T)) break; for (let b = T; from.get(b) !== -1; b = from.get(b)) { const a = from.get(b); cap.set(key(a, b), cap.get(key(a, b)) - 1); cap.set(key(b, a), cap.get(key(b, a)) + 1); } wide++; }
  let room = 0, rn = 0; for (const [, x, y] of tot) { let r = 9; for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) if (!ok(x + a, y + b)) r = Math.min(r, hyp(a, b)); room += r; rn++; }
  const mid = Math.floor(H / 2), row = []; for (let x = 0; x < W; x++) if (ok(x, mid)) row.push(x); let guard = 0; for (const [, x, y] of tot) { let n = 0; for (const c of row) if (hyp(c - x, mid - y) < R.sight) n++; guard = Math.max(guard, n / row.length); }
  const ends = [row[0], row[row.length - 1]], sw = field(ends[0], mid)[mid * W + ends[1]] / R.speed; return { size: MAPS[i].size, cross: best / R.speed, roads, wide, room: room / rn, guard, switch: sw };
}
function play(i, a, b, seed, M) {
  const g = new Game(0, seed, {}, i), bots = [new Bot(g, 0, 1, a), new Bot(g, 1, 1, b)], K = W / 9; let n = 0, ld = 0; const o = seed % 2;
  while (!g.over && g.t < 400) { bots[o].step(1 / 30); bots[1 - o].step(1 / 30); g.step(1 / 30); for (const e of g.ev.splice(0)) { if (e.k === 'heart') { M.hearts++; const s = Math.sign(g.hearts(0) - g.hearts(1)); if (s && s !== ld) { if (ld) M.swing++; ld = s; } } if (e.k === 'die') { const c = Math.floor((e.u.x / W) * 5) + 5 * Math.floor((e.u.y / H) * 8); M.spot[c] = (M.spot[c] || 0) + 1; } }
    if (n++ % 30 === 0) for (const t of [0, 1]) { const L = g.alive(t); if (L.length < 3) continue; M.tn++; const seen = new Set(), sz = []; for (const u of L) { if (seen.has(u)) continue; const q = [u]; seen.add(u); for (const v of q) for (const w of L) if (!seen.has(w) && hyp(w.x - v.x, w.y - v.y) < 2.2 * K) { seen.add(w); q.push(w); } sz.push(q.length); } if (sz.filter((s) => s >= L.length * 0.25).length > 1) M.split++; } }
  M.n++; return g.over ? 1 - g.over.w : 0.5;
}
const ent = (p) => Math.exp(-p.reduce((n, v) => n + (v > 0 ? v * Math.log(v) : 0), 0));
for (const i of pickM) {
  const s = shape(i), M = { n: 0, hearts: 0, swing: 0, split: 0, tn: 0, spot: {} }, V = P.map(() => P.map(() => 0.5));
  if (N) for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) { let w = 0; for (let k = 0; k < N; k++) { const seed = 900 + k * 7919 + a * 131 + b * 17; w += k % 2 ? 1 - play(i, PLAN[P[b]], PLAN[P[a]], seed, M) : play(i, PLAN[P[a]], PLAN[P[b]], seed, M); } V[a][b] = w / N; V[b][a] = 1 - w / N; }
  let x = P.map(() => 1), y = P.map(() => 1); for (let k = 0; k < 20000; k++) { const br = (z) => { let m = 0, mv = -1; P.forEach((_, a) => { const v = z.reduce((n, q, b) => n + q * V[a][b], 0); if (v > mv) { mv = v; m = a; } }); return m; }; const p = br(y), q = br(x); x[p]++; y[q]++; } const sum = x.reduce((a, b) => a + b, 0), mix = x.map((v) => v / sum);
  const read = P.reduce((n, _, b) => n + Math.max(...P.map((_, a) => V[a][b])) - 0.5, 0) / P.length, sp = Object.values(M.spot), st = sp.reduce((a, b) => a + b, 0), f = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '-');
  console.log(`${MAPS[i].name.padEnd(13)} ${s.size.padEnd(2)} | cross ${f(s.cross)}s roads ${s.roads} wide ${s.wide} room ${f(s.room)} guard ${f(s.guard * 100, 0)}% switch ${f(s.switch)}s` + (N ? ` | plans ${f(ent(mix))} read ${f(read * 100, 0)} split ${f((100 * M.split) / M.tn, 0)}% spots ${f(ent(sp.map((v) => v / st)))} hearts ${f(M.hearts / M.n)} swing ${f(M.swing / M.n, 2)} | ${P.map((p, a) => `${p} ${f(100 * (V[a].reduce((n, v) => n + v, 0) - 0.5) / (P.length - 1), 0)}`).join(' ')}` : ''));
}
