// node fog/nettest.mjs [matches]   (also runs in Safari's engine: jsc -m fog/nettest.mjs)
// 1. replay: a match between two computer players is written down as orders, then played again from the orders alone on a fresh copy.
// 2. link: each computer player runs its own copy and sends orders over a slow, lossy pretend network. The two copies must agree.
import { Game } from './sim.js'; import { Bot } from './bot.js'; import { Link, run, digest, STEP } from './link.js';
const log = (...a) => (globalThis.console ? console.log(...a) : print(a.join(' ')));
const N = +((globalThis.process && process.argv[2]) || 6);
const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// a computer player that only gives orders as data, and rolls its own dice so the match's dice stay the same on both copies
function player(sim, team, skill, seed, out) {
  const r = rng(seed), view = new Proxy(sim, { get: (t, k) => (k === 'rnd' ? r : k === 'make' ? (_, c) => out(['make', c]) : k === 'focus2' ? (_, f) => out(['focus', f]) : k === 'card' ? (_, c) => out(['card', c]) : k === 'order' ? (us, x, y) => { const e = sim.units.find((q) => q.team !== team && q.hp > 0 && q.seen[team] && Math.hypot(q.x - x, q.y - y) < 2); const B = sim.base[1 - team]; out(Math.hypot(B.x - x, B.y - y) < 1 && r() < 0.5 ? ['hit', us.map((u) => u.id), -1] : e && r() < 0.5 ? ['hit', us.map((u) => u.id), e.id] : ['go', us.map((u) => u.id), x, y, r() < 0.3 ? 0 : 1]); } : t[k]) }), b = new Bot(view, team, skill);
  return () => { const was = sim.base[team].next; b.step(STEP); const now = sim.base[team].next; if (now !== was) { sim.base[team].next = was; out(['make', now]); } };
}
let all = 2166136261; const fold = (v) => (all = Math.imul(all ^ v, 16777619) >>> 0);
for (let i = 0; i < N; i++) { // 1. replay
  const types = i % 4, seed = 4242 + i * 101, A = new Game(i % 4, seed, undefined, i % 11), B = new Game(i % 4, seed, undefined, i % 11), notes = [];
  let cmds = []; const P = [player(A, 0, 1, seed + 1, (c) => cmds.push([0, c])), player(A, 1, 2, seed + 2, (c) => cmds.push([1, c]))];
  while (!A.over && A.t < 600) { cmds = []; P[0](); P[1](); for (const [t, c] of cmds) run(A, t, c); notes.push(cmds); A.step(STEP); A.ev.length = 0; }
  for (const l of notes) { if (B.over) break; for (const [t, c] of l) run(B, t, c); B.step(STEP); B.ev.length = 0; }
  const ok = digest(A) === digest(B) && A.t === B.t && JSON.stringify(A.over) === JSON.stringify(B.over); fold(digest(A));
  log(`replay ${i} ${['one unit', 'counters', 'openings', 'secrets'][types] + ' on map ' + (i % 11)}: ${ok ? 'same' : 'DIFFERENT'} | ${Math.round(A.t)} s, winner ${A.over ? A.over.w : 'none'}, fingerprint ${digest(A)}`);
}
for (let i = 0; i < N; i++) { // 2. two copies over a bad network: messages arrive late, out of order, or not at all
  const types = i % 4, seed = 777 + i * 31, S = [new Game(i % 4, seed, undefined, i % 11), new Game(i % 4, seed, undefined, i % 11)], net = rng(seed * 3), wire = [], L = [];
  let clock = 0; for (const t of [0, 1]) L[t] = new Link(S[t], t, (m) => { if (net() < 0.25) return; wire.push({ to: 1 - t, at: clock + 0.04 + net() * 0.25, m: JSON.parse(JSON.stringify(m)) }); });
  const P = [0, 1].map((t) => player(S[t], t, 1 + t, seed + t, (c) => L[t].order(c)));
  let waits = 0; const step = (t) => () => { S[t].step(STEP); S[t].ev.length = 0; };
  for (let f = 0; f < 60 * 900 && !(S[0].over && S[1].over); f++) {
    const dt = 1 / 60 + (net() - 0.5) * 0.01; clock += dt;
    for (let k = wire.length - 1; k >= 0; k--) if (wire[k].at <= clock) { const w = wire.splice(k, 1)[0]; L[w.to].receive(w.m); }
    for (const t of [0, 1]) { if (!S[t].over) P[t](); if (!L[t].advance(dt, step(t))) waits++; }
  }
  const ok = digest(S[0]) === digest(S[1]) && JSON.stringify(S[0].over) === JSON.stringify(S[1].over) && !L[0].bad && !L[1].bad;
  log(`link ${i} ${['one unit', 'counters', 'openings', 'secrets'][types] + ' on map ' + (i % 11)}: ${ok ? 'same' : 'DIFFERENT'} | ${Math.round(S[0].t)} s, winner ${S[0].over ? S[0].over.w : 'none'}, played ${Math.round(clock)} s, waited ${(waits / 120).toFixed(1)} s, order delay now ${L[0].delay}/${L[1].delay} turns`);
}
log('all replays', all);
