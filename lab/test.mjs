// node lab/test.mjs game [n] [skillA] [skillB]   how matches between computer players go
import { STEP } from './link.js';
const [, , id = 'feint', n = '100', a = '1', b = '1'] = process.argv; const { Sim, Bot } = await import(`./${id}.sim.js`);
const w = [0, 0, 0], T = [], X = {}; const t0 = Date.now();
for (let i = 0; i < +n; i++) {
  const g = new Sim(1000 + i * 7919), B = [new Bot(g, 0, +a, 5 + i * 31), new Bot(g, 1, +b, 9 + i * 57)]; let lead = null;
  while (!g.over && g.t < 900) { const o = i % 2; B[o].step(STEP); B[1 - o].step(STEP); g.step(STEP); g.last = g.ev; g.ev = []; for (const e of g.last) X[e.k] = (X[e.k] || 0) + 1; }
  w[g.over && g.over.w >= 0 ? g.over.w : 2]++; T.push(g.t);
}
T.sort((x, y) => x - y); const q = (f) => Math.round(T[Math.floor(T.length * f)]);
console.log(`${id} ${a}v${b} | wins ${w.join('-')} | secs ${q(0.1)}/${q(0.5)}/${q(0.9)} | per match ${Object.entries(X).map(([k, v]) => k + ' ' + (v / n).toFixed(1)).join(', ')} | ${Date.now() - t0} ms`);
