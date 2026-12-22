// Counters: does watching and answering beat building the same thing?   node mixtest.mjs games map
import { Game, MAPS } from './sim.js'; import { Bot } from './bot.js';
const N = +process.argv[2] || 200, i = +process.argv[3] || 0, S = { answer: { counter: 1 }, even: { mix: 'even' }, one: { mix: 'blade' } }, K = Object.keys(S), out = [];
for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) { let w = 0; for (let n = 0; n < N; n++) { const t = n % 2, g = new Game(1, 300 + n * 7919, JSON.parse(process.argv[4] || '{}'), i), P = [new Bot(g, t, 1, S[K[a]]), new Bot(g, 1 - t, 1, S[K[b]])], z = (n >> 1) % 2; while (!g.over && g.t < 400) { P[z].step(1 / 30); P[1 - z].step(1 / 30); g.step(1 / 30); g.ev.length = 0; } if (g.over && g.over.w === t) w++; } out.push(`${K[a]} beats ${K[b]} ${Math.round((100 * w) / N)}%`); }
console.log(MAPS[i].name.padEnd(14), out.join('   '));
