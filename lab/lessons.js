// Short scenes for each prototype, set up by hand. Each step has: say (trailer words), ask (words when it is your turn), do (the gesture),
// when (wait for this first) and ok (the step is done). A scene ends when done() is true, showing `after`.
import { Sim as Feint } from './feint.sim.js'; import { Sim as Jinx } from './jinx.sim.js'; import { Sim as Flood, straight, ux } from './floodgate.sim.js'; import { Sim as War, CAMPS } from './warband.sim.js'; import { Sim as Line } from './linebreak.sim.js';

/* ---- Feint ---- */
const P = (g, i) => [g.posts[i].x, g.posts[i].y], mine = (g) => g.cols.find((c) => c.team === 0);
function feint(own, foe) { let g; for (let s = 1; !g || g.posts.length !== 9; s++) g = new Feint(s); g.acc = [-1e6, -1e6]; for (const [t, l] of [[0, own], [1, foe]]) for (const [i, n] of Object.entries(l)) Object.assign(g.posts[i], { own: t, n }); return g; }
export const LESSONS = {
  feint: [
    { make: () => feint({ 0: 14 }, { 1: 9 }), steps: [{ say: 'Drag from post to post to send soldiers', ask: 'Your turn: drag from your home to the post on the left', do: { drag: (g) => [P(g, 0), P(g, 2)] }, ok: (g) => g.cols.some((c) => c.team === 0) || g.posts[2].own === 0 }], speed: 1.5, done: (g) => g.posts.filter((p) => p.own === 0).length > 1, after: 'It’s yours. Take their home to win', hold: 1.4 },
    { make: () => feint({ 0: 9, 2: 4, 4: 5 }, { 1: 9, 3: 8, 5: 7, 8: 6 }), foe: (g, m) => { if (!m.a && m.t > 0.5) { m.a = 1; g.cmd(1, ['send', 8, 4, 0]); } }, steps: [], then: 'Here they come! But how many? You only see “?”', done: (g, m) => m.a && !g.cols.length, after: 'Just one soldier. It was a bluff!', hold: 2.4 },
    { make: () => feint({ 0: 6, 2: 3, 4: 4, 8: 15 }, { 1: 2, 3: 8, 5: 7 }), foe: (g, m) => { const c = mine(g); if (!m.a && c && c.to === 5 && c.d > 1.1) { m.a = 1; g.cmd(1, ['send', 3, 5, 2]); } },
      steps: [
        { say: 'Now you bluff. Send everyone', ask: 'Now you bluff. Tap All', do: { press: '2' }, ok: (g, m) => m.view.amt === 2 },
        { say: 'March on the top left…', ask: 'Drag from the middle post to the top left', read: 0.4, do: { drag: (g) => [P(g, 8), P(g, 5)] }, ok: (g) => g.cols.some((c) => c.team === 0) },
        { say: 'They rush to defend it. Turn back!', ask: 'They rushed over to defend. Tap your army to turn it back!', idle: 'March on the top left…', read: 0.2, when: (g, m) => m.a && mine(g)?.d > 1.7, do: { tap: (g) => { const c = mine(g); return c && [c.x, c.y]; } }, ok: (g) => g.cols.some((c) => c.team === 0 && c.back) || g.posts[8].n > 9 },
        { say: 'Now hit the post they left empty', ask: 'Now drag to the post they left empty, top right', idle: 'Back to the middle…', read: 0.2, when: (g) => g.posts[8].n > 9, do: { drag: (g) => [P(g, 8), P(g, 3)] }, ok: (g) => mine(g)?.to === 3 || g.posts[3].own === 0 },
        { say: 'Their home is wide open', ask: 'Their home is wide open. Take it!', idle: 'Go, go, go!', read: 0.3, when: (g) => g.posts[3].own === 0, do: { drag: (g) => [P(g, 3), P(g, 1)] }, ok: (g) => mine(g)?.to === 1 || !!g.over },
      ], speed: 1.7, done: (g) => g.over?.w === 0, after: 'Home taken. You win!' },
  ],

  /* ---- Jinx ---- */
  jinx: [
    { make: () => jinx({ 1: [3, 6], 5: [3, 2] }, [3, 4]), foe: (g, m) => plan(g, m, { 5: [[3, 3], [3, 4]] }), steps: [
      { say: 'You both want the pearl. Plan your move', ask: 'You both want the pearl. Drag fire onto it', do: { drag: () => [[3.5, 6.5], [3.5, 4.5]] }, ok: (g) => g.P[0].plan.length === 2 },
      { say: 'Tap Go, and everyone moves at once', ask: 'Tap Go. Everyone moves at once', read: 0.6, do: { press: 'go' }, ok: (g) => g.ready[0] || g.phase !== 'plan' }], fail: missed, done: (g) => g.phase === 'end' && g.O.by === 1, after: 'Fire beats leaf. The pearl is yours!' },
    { make: () => jinx({ 3: [2, 5], 6: [4, 3] }, [3, 4]), foe: (g, m) => plan(g, m, { 6: [[3, 3], [3, 4]] }), steps: [
      { say: 'Water against water…', ask: 'They have water too. Go for the pearl and see', read: 0.7, do: { drag: () => [[2.5, 5.5], [3.4, 5.5], [3.5, 4.5]] }, ok: (g) => g.P[2].plan.length === 2 },
      { say: 'Water against water…', ask: 'Tap Go', read: 0.1, do: { press: 'go' }, ok: (g) => g.ready[0] || g.phase !== 'plan' }], fail: missed, done: (g) => g.P[2].out > 0 && g.P[5].out > 0, after: 'Jinx! Same against same: both are out', hold: 2.4 },
    { make: () => { const g = jinx({ 1: [3, 6], 2: [1, 8], 6: [2, 7] }, [3, 6]); g.O.by = 1; return g; }, foe: (g, m) => plan(g, m, { 6: [[2, 8], [3, 8]] }), steps: [
      { say: 'Carry the pearl home… but water is waiting', ask: 'You have the pearl. Drag fire down to your home row', do: { drag: () => [[3.5, 6.5], [3.5, 8.5]] }, ok: (g) => g.P[0].plan.length === 2 },
      { say: 'So send leaf to cut it off', ask: 'Water will cut you off! Drag leaf one step right to stop it', read: 0.8, do: { drag: () => [[1.5, 8.5], [2.5, 8.5]] }, ok: (g) => g.P[1].plan.length > 0 },
      { say: 'Go!', ask: 'Tap Go', read: 0.3, do: { press: 'go' }, ok: (g) => g.ready[0] || g.phase !== 'plan' }], fail: missed, done: (g) => g.score[0] > 0, after: 'Home! First to three wins' },
  ],

  /* ---- Floodgate ---- */
  floodgate: [
    { make: () => { const g = flood(0.8, 7.6); g.S[0][0].type = 'fire'; g.S[0][1].type = 'water'; foes(g, 3.1, ['leaf', 'leaf', 'leaf'], 11.2); mates(g, 0, ['fire', 'fire', 'fire'], 7.5); return g; }, steps: [
      { say: 'They’re slipping past you! Pull your stream across', ask: 'They’re slipping past! Put your thumb on the red stream and pull it right', read: 1.3, do: { drag: () => [[0.9, 8], [3, 8]], dur: 0.8 }, ok: (g) => Math.max(...g.S[0][0].xs.slice(6, 14)) > 2 }], speed: 1.25, fail: (g) => g.hp[0] < 12, done: (g) => !g.U.some((u) => u.team === 1), then: 'Every unit follows the line…', after: 'Fire beats leaf. Stream held!' },
    { make: () => { const g = flood(2, 7.6); g.S[0][0].type = 'leaf'; g.S[0][0].next = 0.2; g.S[0][1].type = 'fire'; foes(g, 2, ['fire', 'fire'], 7.8); mates(g, 0, ['leaf'], 8.2); return g; }, foe: (g, m, dt) => { if (g.S[0][0].type === 'water') g.S[0][0].next += dt * 0.6; }, steps: [
      { say: 'Fire is burning your leaves. Switch to water', ask: 'Fire is burning your leaves. Tap water for the left stream', read: 1.2, do: { press: 't0water' }, ok: (g) => g.S[0][0].type === 'water' }], speed: 1.5, fail: (g) => g.hp[0] < 11, done: (g) => !g.U.some((u) => u.team === 1), then: 'Water puts out fire…', after: 'Always run the colour that beats theirs' },
    { make: () => { const g = flood(1.8, 7.2); g.S[0][0].type = 'water'; g.S[0][1].type = 'fire'; g.S[0][1].pool = ['fire', 'fire']; g.S[0][1].out = 2.5; g.S[0][0].dam = true; g.hp[1] = 4; foes(g, 7.2, ['leaf', 'leaf'], 1.6); return g; }, foe: (g, m, dt) => { if (g.S[0][1].dam) { g.S[0][1].next += dt * 1.1; m.dam = 1; } }, steps: [
      { say: 'Dam a stream to save units up…', ask: 'Tap Dam under the right stream to save units up', read: 0.6, do: { press: 'd1' }, ok: (g) => g.S[0][1].dam },
      { say: '…then let the flood go!', ask: 'Five saved up. Release the flood!', idle: 'Saving up…', read: 0.3, when: (g) => g.S[0][1].pool.length >= 5, do: { press: 'd1' }, ok: (g) => !g.S[0][1].dam }], speed: (g, m) => (g.S[0][1].dam ? 1.4 : m.dam ? 2.8 : 1), fail: (g, m) => m.t > 40, done: (g) => g.over?.w === 0, then: 'Five at once…', after: 'Their gate breaks. You win!' },
  ],

  /* ---- Warband ---- */
  warband: [
    { make: () => war(6, []), steps: [{ say: 'One thumb steers. The whole band follows', ask: 'Drag anywhere and steer to the ringed camp on the left', read: 0.4, do: { steer: (g, m) => { const c = g.cap[0]; if (c.x < 2.1) m.w = 1; return m.w ? [CAMPS[0].x - c.x, CAMPS[0].y - c.y] : [1.6 - c.x, 11.9 - c.y]; }, at: [6.4, 10.5] }, ok: (g) => g.camps[0].own === 0 }], speed: 1, done: (g) => g.fort[1] < 15, then: 'Hold more camps than they do…', after: 'Each hit steals a stone from their fort for yours', hold: 2.4 },
    { make: () => { const g = war(7, [[4, 5.6], [5, 5.3], [6, 5.6], [4.5, 4.7], [5.5, 4.7]]); Object.assign(g.cap[0], { x: 5, y: 10.4 }); g.band(0).forEach((u, i) => { u.x = 4 + (i % 4) * 0.7; u.y = 11 + (i > 3 ? 0.6 : 0); }); for (const u of g.band(1)) u.hp = 26; return g; }, steps: [
      { say: 'Shots are slow. Weave, and they miss', ask: 'Steer up towards them. Weave so their shots miss', read: 0.3, do: { steer: (g, m) => { const c = g.cap[0]; return [Math.sin(m.t * 5) * 1.6, c.y > 8.3 ? -1 : -0.2]; }, at: [5, 12.6] }, ok: (g, m) => { const c = g.cap[0]; if (c.y < 8.5) m.n = (m.n || 0) + 1; return (m.n || 0) > 25; } },
      { say: 'Double-tap to charge!', ask: 'Close enough. Double-tap anywhere to charge!', read: 0, do: { tap: () => [5, 12.6], double: true }, ok: (g) => g.cap[0].cool > 0 || g.band(1).length < 2 }], fail: (g) => g.cap[0].dead > 0, done: (g) => g.band(1).length === 0, then: 'Get them!', after: 'All gone', hold: 1.5 },
    { make: () => { const g = war(8, []); Object.assign(g.cap[0], { x: 5, y: 8.1 }); g.band(0).forEach((u, i) => { u.x = 4.3 + (i % 3) * 0.6; u.y = 8.5 + ((i / 3) | 0) * 0.4; }); g.camps[1].own = 0; g.fort = [27, 3]; g.lost = [0, 2]; return g; }, steps: [
      { say: 'Tap a camp, and three go to hold it', ask: 'Tap the camp on the left to send 3 to hold it', read: 0.7, do: { tap: () => [CAMPS[0].x, CAMPS[0].y] }, ok: (g) => g.band(0).some((u) => u.post) },
      { say: '…while you take the other one', ask: 'Now steer to the camp on the right yourself', read: 0.2, do: { steer: (g, m) => { const c = g.cap[0]; if (c.y < 6.6) m.w = 1; return m.w ? [CAMPS[2].x - c.x, CAMPS[2].y - c.y] : [5.2 - c.x, 6.3 - c.y]; }, at: [2.6, 12.4] }, ok: (g) => g.camps[2].own === 0 || !!g.over }], speed: 1.6, done: (g) => g.over?.w === 0, then: 'Three camps, all firing…', after: 'Their fort falls. You win!' },
  ],

  /* ---- Linebreak ---- */
  linebreak: [
    { make: () => line({ horse: [2.2, 11, 0, -1], spear: [5, 12.6, 0, -1], bow: [7, 12.6, 0, -1] }, { bow: [6.2, 6.6, 0, 1] }), foe: still([0, 1]), steps: [{ say: 'Draw where a squad should march. Go round the back…', ask: 'Put a finger on your horse, draw a loop round behind them, and end on them', read: 1, do: { drag: () => [[2.2, 11], [1.9, 8.2], [2.6, 5.6], [4.6, 4], [6.2, 4], [6.2, 6.4]] }, ok: (g) => q0(g, 'horse').path.length > 2 }], speed: 1.9, fail: gone('horse', 7), done: (g) => g.score[0] > 0, then: 'They never see it coming…', after: 'Hit from behind, a line breaks', hold: 2.3 },
    { make: () => line({ spear: [4.8, 9.8, 0, -1], horse: [8.2, 11.6, 0, -1], bow: [2, 12.8, 0, -1] }, { spear: [4.8, 6.2, 0, 1] }), foe: still([0, 1]), steps: [
      { say: 'Hold them from the front, and they can’t turn', ask: 'Drag your spears straight into theirs to hold them', read: 1, do: { drag: () => [[4.8, 9.8], [4.8, 6.4]] }, ok: (g) => q0(g, 'spear').path.length > 0 || !!q0(g, 'spear').pin },
      { say: 'Then swing the horse in behind', ask: 'They’re stuck. Draw your horse round behind them', idle: 'Hold them from the front, and they can’t turn', read: 0.3, when: (g) => !!q0(g, 'spear').pin, do: { drag: () => [[8.2, 11.6], [8.4, 8.8], [7.6, 5], [5.6, 3.8], [4.8, 4.2], [4.8, 6]] }, ok: (g) => q0(g, 'horse').path.length > 2 }], speed: 1.9, fail: gone('horse', 7), done: (g) => g.score[0] > 0, then: 'Pinned in front, hit from behind…', after: 'Broken! They run home and come back later', hold: 2.3 },
    { make: () => { const g = line({ spear: [4.6, 8.8, 0, -1], horse: [8.3, 9, 0, -1], bow: [4.2, 11.4, 0, -1] }, { spear: [4.6, 6.6, 0, 1], bow: [3.4, 5, 0, 1] }); g.score = [6, 5]; q0(g, 'spear').path = [[4.6, 6.7]]; return g; }, foe: still([0, 1]), steps: [{ say: 'And if nobody’s home, burn their camp', ask: 'Nobody is guarding their camp. Ride your horse up the right and burn it', read: 1, do: { drag: () => [[8.3, 9], [8.5, 6], [7.6, 3], [5.1, 1.2]] }, ok: (g) => q0(g, 'horse').path.length > 1 }], speed: 1.9, fail: gone('horse', 9), done: (g) => g.over?.w === 0, then: 'Ride!', after: 'Seven flags. You win!' },
  ],
};
/* ---- helpers for setting the scenes up ---- */
function jinx(at, orb) { const g = new Jinx(1); for (const p of g.P) { const q = at[p.id]; if (q) { p.x = q[0]; p.y = q[1]; } else p.out = 99; } g.O = { x: orb[0], y: orb[1], by: 0 }; g.ev = []; return g; }
function plan(g, m, l) { if (m.a) return; m.a = 1; for (const [id, p] of Object.entries(l)) g.cmd(1, ['plan', +id, p]); g.cmd(1, ['ready', 1]); }
function missed(g) { return g.turn > 1; }
function flood(a, b) { const g = new Flood(3); g.S[0][0].xs = straight(a, 0); g.S[0][1].xs = straight(b, 0); for (const i of [0, 1]) { g.S[1][i].dam = true; g.S[1][i].xs = straight(i ? 7.2 : 1.8, 1); } return g; }
function foes(g, x, types, p) { const i = x < 4.5 ? 1 : 0; g.S[1][i].xs = straight(ux(1, x), 1); types.forEach((k, n) => { g.spawn(1, i, k); const u = g.U[g.U.length - 1]; u.p = p - n * 1.5; [u.x, u.y] = g.at(1, i, u.p); }); g.eyes(); }
function mates(g, i, types, p) { types.forEach((k, n) => { g.spawn(0, i, k); const u = g.U[g.U.length - 1]; u.p = p - n * 1.9; [u.x, u.y] = g.at(0, i, u.p); }); g.eyes(); }
function war(n, posts) { const g = new War(4); g.next = [-1e6, -1e6]; g.cap[1].dead = 1e6; g.U = g.U.filter((u) => u.boss); for (let i = 0; i < n; i++) g.add(0); for (const [x, y] of posts) { const u = g.add(1); Object.assign(u, { x, y, post: { x, y } }); } g.ev = []; return g; }
function line(own, foe) { const g = new Line(2); g.Q = g.Q.filter((q) => (q.team ? foe : own)[q.type]); for (const q of g.Q) { const [x, y, fx, fy] = (q.team ? foe : own)[q.type]; Object.assign(q, { x, y, fx, fy }); } g.see(); return g; }
function q0(g, k) { return g.Q.find((q) => q.team === 0 && q.type === k); }
function still([fx, fy]) { return (g) => { for (const q of g.Q) if (q.team === 1 && q.state === 'ok' && !q.path.length) { q.fx = fx; q.fy = fy; } }; }
function gone(k, sec) { return (g, m) => { const q = q0(g, k); if (q.state !== 'ok') return true; if (!q.path.length && m.moved) m.still = (m.still || 0) + 1 / 60; if (q.path.length) { m.moved = 1; m.still = 0; } return (m.still || 0) > sec; }; }
