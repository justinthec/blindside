import { Sim, Bot, W, H, ROCKS, CARRY, GOAL, rock, dist } from './jinx.sim.js';
import { BEATS } from './det.js';
import { INK, KIND, svg } from './stage.js';
const c5 = (v) => v + 0.5, key = (x, y) => y * W + x;
class View {
  constructor(s) { this.s = s; this.drag = null; this.pos = new Map(); this.peek = null; this.sentGo = false; }
  pips(n) { return Array.from({ length: GOAL }, (_, i) => `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="${i < n ? '#fff' : 'none'}" stroke="#171a21" stroke-width="2.5"/></svg>`).join(''); }
  top() { const g = this.s.sim, me = this.s.me; return [this.pips(g.score[me]), g.phase === 'plan' ? (g.clock ? `${Math.max(0, Math.ceil(g.left))}` : 'Plan') : g.phase === 'go' || g.phase === 'end' ? 'Move!' : 'Score!', this.pips(g.score[1 - me])]; }
  bar() { const g = this.s.sim, me = this.s.me, plan = g.phase === 'plan', r = g.ready[me], any = g.P.some((p) => p.team === me && p.plan.length); return `<button data-b="rps" aria-label="Fire beats leaf, leaf beats water, water beats fire" style="max-width:150px"><span style="display:flex;gap:3px;align-items:center"><span style="color:${KIND.fire.c}">${svg('fire', 22)}</span>›<span style="color:${KIND.leaf.c}">${svg('leaf', 22)}</span>›<span style="color:${KIND.water.c}">${svg('water', 22)}</span>›</span><small>beats the next</small></button><button data-b="go" class="big" ${plan && !(r && !g.clock) ? '' : 'disabled'}>${!plan ? '…' : r ? (g.clock ? 'Waiting… tap to change' : '…') : any ? 'Go!' : 'Stay put'}</button>`; }
  press(b) { const g = this.s.sim, me = this.s.me; if (b === 'rps') return this.s.say('Fire burns leaf, leaf drinks water, water puts out fire. Same against same: both are out', 3); if (g.phase !== 'plan') return; const r = !g.ready[me]; this.s.act(['ready', r ? 1 : 0]); this.s.sound(r ? 'go' : 'click'); if (g.turn > 1) this.s.mark('go'); }
  key(k, d, e) { if (d && (k === ' ' || k === 'enter') && e.target.tagName !== 'BUTTON') this.press('go'); }
  cell(p) { return [Math.floor(p.x), Math.floor(p.y)]; }
  who(p, team) { let b = null, bd = 0.85; for (const q of this.s.sim.P) if (!q.out && (team === undefined || q.team === team)) { const d = Math.hypot(c5(q.x) - p.x, c5(q.y) - p.y); if (d < bd) { bd = d; b = q; } } return b; }
  down(p) { const g = this.s.sim, me = this.s.me; if (g.phase !== 'plan' || this.drag) return; if (g.ready[me]) { if (!g.clock) return; this.s.act(['ready', 0]); } const q = this.who(p, me); if (q) { this.drag = { id: p.id, u: q, path: [], moved: false }; this.s.sound('click'); return; } const e = this.who(p, 1 - me); this.peek = e || null; }
  move(p) { const d = this.drag; if (!d || d.id !== p.id) return; const [x, y] = this.cell(p), u = d.u; if (x === d.lx && y === d.ly) return; d.lx = x; d.ly = y; if (x === u.x && y === u.y) { if (d.path.length) d.path = []; return; } if (rock(x, y)) return; d.moved = true; const g = this.s.sim, n = g.reach(u), i = d.path.findIndex((c) => c[0] === x && c[1] === y); if (i >= 0) { d.path.length = i + 1; return; }
    const walk = (fx, fy, max) => { const f = dist(x, y), out = []; let a = fx, b = fy; while ((a !== x || b !== y) && out.length < max) { let best = null; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!rock(a + dx, b + dy) && f[key(a + dx, b + dy)] < f[key(a, b)]) { if (!best || Math.abs(c5(a + dx) - p.x) + Math.abs(c5(b + dy) - p.y) < Math.abs(c5(best[0]) - p.x) + Math.abs(c5(best[1]) - p.y)) best = [a + dx, b + dy]; } if (!best) break; out.push(best); [a, b] = best; } return out; };
    const l = d.path[d.path.length - 1] || [u.x, u.y], far = dist(x, y); if (far[key(l[0], l[1])] <= n - d.path.length) d.path.push(...walk(l[0], l[1], n - d.path.length)); else d.path = walk(u.x, u.y, n); this.s.sound('click'); }
  up(p, off) { this.peek = null; const d = this.drag; if (!d || d.id !== p.id) return; this.drag = null; if (off) return; this.s.act(['plan', d.u.id, d.path]); if (!this.s.demo) d.u.plan = d.path.map((c) => [...c]); this.s.sound('ack'); if (d.path.length) this.s.mark('move'); }
  events(ev) {
    const s = this.s; for (const e of ev) {
      if (e.k === 'beat') { const mine = e.win.team === s.me; s.pop(c5(e.x), c5(e.y), KIND[e.win.type].c, 1.4, 14); s.fx({ k: 'text', x: c5(e.x), y: c5(e.y) - 0.2, s: `${KIND[e.win.type].name}!`, c: '#fff', T: 0.9, size: 0.5 }); s.sound(mine ? 'kill' : 'lost'); s.shake = 7; }
      else if (e.k === 'jinx') { s.pop(c5(e.x), c5(e.y), '#fff', 1.7, 18); s.fx({ k: 'text', x: c5(e.x), y: c5(e.y) - 0.2, s: 'JINX!', c: '#fff', T: 1.1, size: 0.75 }); s.sound('stun'); s.shake = 8; }
      else if (e.k === 'grab') { s.pop(c5(e.p.x), c5(e.p.y), '#ffe9a8', 1.1); s.sound(e.p.team === s.me ? 'take' : 'taken'); } else if (e.k === 'score') { s.sound(e.team === s.me ? 'win' : 'blast'); s.call?.(e.team === s.me ? 'You score!' : 'They score'); s.shake = 12; } else if (e.k === 'back') s.pop(c5(e.p.x), c5(e.p.y), s.side(e.p.team), 0.8); else if (e.k === 'go') { this.drag = null; s.sound('dash'); }
    }
  }
  heat() { return this.s.sim.phase === 'plan' ? 0 : 2; }
  verdict(w) { const [a, b] = this.s.sim.score, m = this.s.me ? b : a, t = this.s.me ? a : b; return w < 0 ? `${m} – ${t} after 30 turns.` : w ? `You carried the pearl home ${m} times to their ${t}.` : `They carried the pearl home ${t} times to your ${m}.`; }
  arrows(p, path, col, wide = 1) { const s = this.s, C = s.C, P = [[p.x, p.y], ...path].map(([x, y]) => [s.sx(c5(x)), s.sy(c5(y))]); if (P.length < 2) return; const [ax, ay] = P[P.length - 2], [bx, by] = P[P.length - 1]; s.line(P, INK, C * 0.3 * wide); s.line(P, col, C * 0.18 * wide); s.arrow(bx, by, Math.atan2(by - ay, bx - ax), C * 0.3, INK); s.arrow(bx, by, Math.atan2(by - ay, bx - ax), C * 0.22, col); }
  draw(dt) {
    const s = this.s, G = s.sim, g = s.g, C = s.C, me = s.me, plan = G.phase === 'plan', d = this.drag; s.open('#0f3a45');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = Math.min(s.sx(x), s.sx(x + 1)), Y = Math.min(s.sy(y), s.sy(y + 1)), mine = y === (me ? 0 : H - 1), theirs = y === (me ? H - 1 : 0); if (rock(x, y)) continue; s.box(X + 2, Y + 2, C - 4, C - 4, C * 0.18, mine ? '#8a7426' : theirs ? '#4e3a86' : (x + y) % 2 ? '#1c5866' : '#1a5160'); }
    for (const [x, y] of ROCKS) { const X = s.sx(c5(x)), Y = s.sy(c5(y)); s.box(X - C * 0.43, Y - C * 0.36, C * 0.86, C * 0.82, C * 0.22, '#0a2229'); s.box(X - C * 0.43, Y - C * 0.45, C * 0.86, C * 0.78, C * 0.22, '#41606a'); }
    const sel = d ? d.u : this.peek; if (sel && plan) { const n = G.reach(sel), f = dist(sel.x, sel.y); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!rock(x, y) && f[key(x, y)] <= n && f[key(x, y)] > 0) s.disc(s.sx(c5(x)), s.sy(c5(y)), C * 0.13, sel.team === me ? '#ffffff90' : '#c3a2ffc0'); }
    if (!G.O.by) { const X = s.sx(c5(G.O.x)), Y = s.sy(c5(G.O.y)), b = Math.sin(s.now * 4) * C * 0.03; s.disc(X, Y, C * 0.36 + b, '#ffe9a82e'); s.disc(X, Y, C * 0.23, '#fff6d8', 3); s.disc(X - C * 0.07, Y - C * 0.08, C * 0.06, '#fff'); }
    if (plan) for (const p of G.P) if ((p.team === me) && !p.out) { const path = d && d.u === p ? d.path : p.plan; if (path.length) this.arrows(p, path, KIND[p.type].c); }
    for (const p of G.P) {
      if (p.out) { const h = { x: p.team ? 5 - p.i * 2 : 1 + p.i * 2, y: p.team ? 0 : H - 1 }; this.pos.delete(p.id); if (p.out <= 2) { g.globalAlpha = 0.4; s.disc(s.sx(c5(h.x)), s.sy(c5(h.y)), C * 0.25, KIND[p.type].c, 2); s.icon(p.type, s.sx(c5(h.x)), s.sy(c5(h.y)), C * 0.15); g.globalAlpha = 1; } continue; }
      let q = this.pos.get(p.id); if (!q || Math.abs(q[0] - p.x) + Math.abs(q[1] - p.y) > 3.2) this.pos.set(p.id, (q = [p.x, p.y])); const k = 1 - Math.exp(-dt * 13); q[0] += (p.x - q[0]) * k; q[1] += (p.y - q[1]) * k;
      const X = s.sx(c5(q[0])), Y = s.sy(c5(q[1])), r = C * 0.37 * (d && d.u === p ? 1.12 : 1); if (plan && p.team === me && !p.plan.length && !(d && d.u === p) && !s.demo && !G.ready[me]) s.ring(X, Y, r + 8 + Math.sin(s.now * 5) * 2, '#ffffff70', 2.5);
      s.disc(X, Y, r + 4.5, s.side(p.team), 3); s.disc(X, Y, r - 1, KIND[p.type].c); s.icon(p.type, X, Y, r * 0.66); if (G.O.by === p.id) { s.disc(X + r * 0.75, Y - r * 0.8, C * 0.17, '#fff6d8', 3); s.disc(X + r * 0.7, Y - r * 0.9, C * 0.045, '#fff'); }
      if (d && p.team !== me) { const win = BEATS[d.u.type] === p.type, lose = BEATS[p.type] === d.u.type; s.text(win ? '✓' : lose ? '✕' : '=', X, Y + (Y - s.oy < C ? 1 : -1) * (r + C * 0.16), C * 0.42, win ? '#7dffa6' : lose ? '#ff8a78' : '#fff'); }
    }
    s.effects(dt); s.close(); if (!s.demo) s.text('Bring the pearl to this row', s.sx(W / 2), s.oy + C * H + 17, 15, '#ffe9a8', null);
  }
}
export default {
  id: 'jinx', name: 'Jinx', ground: '#1a5160', W, H, Sim, Bot, View, bar: 70, start: 'Turn 1', friend: { clock: 15 }, solo: { clock: 0 }, demo: { clock: 0 }, demoSkill: 0, mins: 'About 3 minutes', verb: 'Both sides plan in secret. Then everybody moves at once.',
  pitch: 'Rock paper scissors you can walk around in. Guess where they’ll step, and be there with the right colour.',
  how: [['<path d="M4 18h7V8h8M15 4l4 4-4 4"/>', `<b>Drag each piece</b> up to 3 squares, then tap Go. You both move at the same moment.`], ['<circle cx="7" cy="8" r="3.500"/><circle cx="17" cy="8" r="3.500"/><circle cx="12" cy="17" r="3.500"/>', '<b>Fire beats leaf, leaf beats water, water beats fire.</b> Same against same: both are out.'], ['<circle cx="12" cy="9" r="5"/><path d="M5 20h14"/>', `<b>Carry the pearl to your own row.</b> The carrier only moves ${CARRY} squares, so guard it. First to ${GOAL} wins.`]],
  hints: [
    { id: 'move', when: (v, g) => g.phase === 'plan', say: 'Drag a piece to plan its steps. The pearl is in the middle', sec: 25 },
    { id: 'go', when: (v, g) => g.phase === 'plan' && g.turn > 1, say: 'Plan all three, then tap Go. Hold an enemy piece to see how far it can reach', sec: 10 },
    { id: 'guard', when: (v, g, s) => g.O.by && g.P.find((p) => p.id === g.O.by).team === s.me, say: 'You have the pearl! It moves 2 squares a turn. Block the colour that beats it', sec: 7 },
    { id: 'chase', when: (v, g, s) => g.O.by && g.P.find((p) => p.id === g.O.by).team !== s.me, say: 'They have the pearl! Send the colour that beats it to where it will be, not where it is', sec: 7 },
  ],
};
