// node pc/nettest.mjs [matches]   two copies of a match over a slow, lossy pretend network must stay the same
import { Link, digest, STEP } from '../lab/link.js'; import { Rng } from '../lab/det.js'; import { Sim } from './sim.js'; import { Ai } from './ai.js';
let bad = 0; for (let i = 0; i < (+process.argv[2] || 2); i++) {
  const seed = 50 + i, S = [new Sim(seed), new Sim(seed)], net = new Rng(seed * 3), wire = [], L = []; let clock = 0; for (const t of [0, 1]) L[t] = new Link(S[t], t, (m) => { if (net.next() < 0.2) return; wire.push({ to: 1 - t, at: clock + 0.03 + net.next() * 0.2, m: JSON.parse(JSON.stringify(m)) }); });
  const see = (t) => new Proxy(S[t], { get: (o, k) => (k === 'cmd' ? (_, c) => { L[t].order(JSON.parse(JSON.stringify(c))); return true; } : typeof o[k] === 'function' ? o[k].bind(o) : o[k]) }), A = [0, 1].map((t) => new Ai(see(t), t, 1, seed + t)), step = (t) => () => { S[t].step(STEP); S[t].last = S[t].ev; S[t].ev = []; };
  for (let f = 0; f < 60 * 700 && !(S[0].over && S[1].over); f++) { clock += 1 / 60; for (let k = wire.length - 1; k >= 0; k--) if (wire[k].at <= clock) { const w = wire.splice(k, 1)[0]; L[w.to].receive(w.m); } for (const t of [0, 1]) { if (!S[t].over && f % 2) A[t].step(STEP); L[t].advance(1 / 60, step(t)); } }
  while (S[0].tick !== S[1].tick && !S[0].over) { const t = S[0].tick < S[1].tick ? 0 : 1; if (!L[t].advance(1 / 30, step(t))) { for (const w of wire.splice(0)) L[w.to].receive(w.m); clock += 0.05; } }
  const ok = digest(S[0]) === digest(S[1]) && !L[0].bad && !L[1].bad; if (!ok) bad++; console.log(`match ${i}: ${ok ? 'same' : 'DIFFERENT'} | ${Math.round(S[0].t)} s, units ${S[0].U.length}, delay ${L[0].delay}/${L[1].delay}`);
}
console.log(bad ? 'FAILED' : 'in step'); process.exitCode = bad ? 1 : 0;
