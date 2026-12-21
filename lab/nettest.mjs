// node lab/nettest.mjs [matches per game]   two copies of each match over a slow, lossy pretend network must end the same
import { Link, digest, STEP } from './link.js'; import { Rng } from './det.js';
const N = +process.argv[2] || 3; let bad = 0;
for (const id of ['feint', 'jinx', 'floodgate', 'warband', 'linebreak']) {
  const { Sim, Bot } = await import(`./${id}.sim.js`), opts = id === 'jinx' ? { clock: 15 } : undefined;
  for (let i = 0; i < N; i++) {
    const seed = 777 + i * 31, S = [new Sim(seed, opts), new Sim(seed, opts)], net = new Rng(seed * 3), wire = [], L = []; let clock = 0, waits = 0;
    for (const t of [0, 1]) L[t] = new Link(S[t], t, (m) => { if (net.next() < 0.25) return; wire.push({ to: 1 - t, at: clock + 0.04 + net.next() * 0.25, m: JSON.parse(JSON.stringify(m)) }); });
    const view = (t) => new Proxy(S[t], { get: (o, k) => (k === 'cmd' ? (_, c) => L[t].order(JSON.parse(JSON.stringify(c))) : o[k]) }), B = [0, 1].map((t) => new Bot(view(t), t, t ? 1 : i % 3, seed + t)); // each player only sends orders
    const step = (t) => () => { S[t].step(STEP); S[t].last = S[t].ev; S[t].ev = []; };
    for (let f = 0; f < 60 * 700 && !(S[0].over && S[1].over); f++) { const dt = 1 / 60 + (net.next() - 0.5) * 0.01; clock += dt; for (let k = wire.length - 1; k >= 0; k--) if (wire[k].at <= clock) { const w = wire.splice(k, 1)[0]; L[w.to].receive(w.m); } for (const t of [0, 1]) { if (!S[t].over && f % 2) B[t].step(STEP); if (!L[t].advance(dt, step(t))) waits++; } }
    const ok = S[0].over && digest(S[0]) === digest(S[1]) && JSON.stringify(S[0].over) === JSON.stringify(S[1].over) && !L[0].bad && !L[1].bad; if (!ok) bad++;
    console.log(`${id} ${i}: ${ok ? 'same' : 'DIFFERENT'} | ${Math.round(S[0].t)} s, winner ${S[0].over?.w}, waited ${(waits / 120).toFixed(1)} s, delay ${L[0].delay}/${L[1].delay}`);
  }
}
console.log(bad ? `${bad} FAILED` : 'all in step'); process.exitCode = bad ? 1 : 0;
