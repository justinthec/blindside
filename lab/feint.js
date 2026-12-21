import { Sim, Bot, W, H, R } from './feint.sim.js';
import { YOU, INK } from './stage.js';
const hyp = Math.hypot;
class View {
  constructor(s) { this.s = s; this.amt = 1; this.drag = null; }
  top() { const g = this.s.sim, me = this.s.me, t = Math.max(0, Math.ceil(R.late - g.t)), n = (k) => `${g.held(k)} post${g.held(k) === 1 ? '' : 's'}`; return [n(me), t ? `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : 'Next post wins', n(1 - me)]; }
  bar() { return ['<b>One</b><small>a bluff</small>', '<b>Half</b><small>keep some back</small>', '<b>All</b><small>leave it empty</small>'].map((h, i) => `<button data-b="${i}" class="${this.amt === i ? 'on' : ''}" aria-pressed="${this.amt === i}">${h}</button>`).join(''); }
  press(b) { this.amt = +b; this.s.sound('click'); if (b !== '1') this.s.mark('amt'); }
  key(k, d) { if (d && '123'.includes(k)) this.press(String(+k - 1)); }
  post(p, r = 1) { let b = null, bd = r; for (const q of this.s.sim.posts) { const d = hyp(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; b = q; } } return b; }
  army(p) { let b = null, bd = 0.75; for (const c of this.s.sim.cols) if (c.team === this.s.me && !c.back) { const d = hyp(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; b = c; } } return b; }
  down(p) { if (this.drag) return; const c = this.army(p), q = this.post(p, 1.05); if (c && (!q || hyp(q.x - p.x, q.y - p.y) > hyp(c.x - p.x, c.y - p.y))) { this.s.act(['turn', c.id]); this.s.sound('dash'); this.s.mark('turn'); return; } if (q && q.own === this.s.me) this.drag = { id: p.id, from: q, p }; else if (q) this.s.say(q.own < 0 ? 'Nobody holds this yet. Drag from one of your posts to it' : 'Drag from one of your posts to attack this', 1.8); }
  move(p) { if (this.drag?.id === p.id) this.drag.p = p; }
  up(p, off) { const d = this.drag; if (!d || d.id !== p.id) return; this.drag = null; if (off) return; const q = this.post(p, 1.25); if (!q || q === d.from) return; if (d.from.n < 1) { this.s.say('That post is empty', 1.4); return this.s.sound('error'); } this.s.act(['send', d.from.i, q.i, this.amt]); this.s.sound(q.own === this.s.me ? 'ack' : 'attack'); this.s.mark('send'); }
  events(ev) {
    const s = this.s; for (const e of ev) {
      if (e.k === 'cut') { s.fx({ k: 'spark', x: e.x + (Math.random() - 0.5) * 0.5, y: e.y + (Math.random() - 0.5) * 0.5, c: INK, n: 5, r: 0.5, s: Math.random() * 6, T: 0.25 }); s.sound('thrust', e.x, e.y); }
      else if (e.k === 'take') { s.pop(e.p.x, e.p.y, s.side(e.team), 1.4, 14); s.sound(e.team === s.me ? 'take' : 'taken'); if (e.was === s.me) s.shake = 6; }
      else if (e.k === 'clash') s.sound('blast', e.x, e.y); else if (e.k === 'turn' && e.c.team !== s.me) s.fx({ k: 'text', x: e.c.x, y: e.c.y, s: 'turned back!', c: '#fff', size: 0.36, T: 1 }); else if (e.k === 'dead') s.pop(e.c.x, e.c.y, s.side(e.c.team), 0.8);
      else if (e.k === 'send' && e.c.team !== s.me && s.sim.posts[e.c.to].own === s.me) s.sound('warn');
    }
  }
  heat() { return this.s.sim.cols.filter((c) => c.siege || c.foe).length; }
  verdict(w) { const g = this.s.sim; return w < 0 ? 'Equal posts and equal soldiers.' : g.posts[w ? 1 - this.s.me : this.s.me].own === (w ? this.s.me : 1 - this.s.me) ? (w ? 'You took their home.' : 'They took your home. Keep a few soldiers there, or call an army back in time.') : w ? 'You held more posts when time ran out.' : 'They held more posts when time ran out.'; }
  fort(X, Y, r, c, home) { const g = this.s.g; if (home) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; g[i ? 'lineTo' : 'moveTo'](X + Math.cos(a) * r * 1.22, Y + Math.sin(a) * r * 1.22); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = r * 0.42; g.strokeStyle = INK; g.stroke(); g.fillStyle = c; g.fill(); this.s.ring(X, Y, r * 0.92, '#171a2140', 3); } else { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; this.s.disc(X + Math.cos(a) * r * 0.98, Y + Math.sin(a) * r * 0.98, r * 0.24, INK); } this.s.disc(X, Y, r, c, r * 0.18); } }
  draw(dt) {
    const s = this.s, G = s.sim, g = s.g, C = s.C, me = s.me; s.open('#efe3c4');
    g.fillStyle = '#e6d7b1'; for (const [x, y, r] of [[1, 1.6, 1.5], [8.3, 5, 1.1], [0.4, 5, 1], [8, 12.4, 1.5], [0.7, 9, 1.1], [8.6, 9, 1]]) s.disc(s.sx(x), s.sy(y), r * C, '#e6d7b1');
    for (const [a, b] of G.roads) { const p = G.posts[a], q = G.posts[b], P = [[s.sx(p.x), s.sy(p.y)], [s.sx(q.x), s.sy(q.y)]]; s.line(P, '#b99f6b', C * 0.34); s.line(P, '#f8efd8', C * 0.24); s.line(P, '#cdb98a', 2, [2, 9]); }
    const d = this.drag, hov = d && this.post(d.p, 1.25); if (d && hov && hov !== d.from) { const r = G.route(me, d.from.i, hov.i); if (r) { const P = r.map((i) => [s.sx(G.posts[i].x), s.sy(G.posts[i].y)]); s.line(P, INK, C * 0.24); s.line(P, YOU, C * 0.14, [C * 0.3, C * 0.3], 50); } }
    for (const p of G.posts) { const X = s.sx(p.x), Y = s.sy(p.y), home = p.home >= 0, r = C * (home ? 0.62 : 0.5), c = p.own < 0 ? '#c9bd9f' : s.side(p.own), see = s.demo || G.sees(me, p), hit = G.t - p.hit < 0.08;
      if (d && (d.from === p || hov === p)) s.ring(X, Y, r * 1.62, '#fff', 6); this.fort(X, Y, r, hit ? '#fff' : c, home); const bump = G.t - (p.grew ?? -9) < 0.12 && see ? 1.12 : 1; s.text(see ? String(p.n) : '?', X, Y + 1, C * (home ? 0.66 : 0.56) * bump, p.own === 1 - me ? '#fff' : INK, p.own === 1 - me ? INK : null); if (home) { s.text(p.home === me ? 'HOME' : 'THEIR HOME', X, Y + C * (p.home === me ? 1.02 : -1.02), C * 0.27, INK, '#efe3c4'); } }
    for (const c of G.cols) { // every army looks the same size on purpose
      const [X, Y] = s.at(c), q = G.posts[c.to], col = s.side(c.team), a = Math.atan2(s.sy(q.y) - Y, s.sx(q.x) - X), hop = c.siege || c.foe ? 0 : Math.abs(Math.sin(s.now * 9 + c.id)) * C * 0.06, see = s.demo || c.team === me || c.siege || c.foe;
      s.arrow(X + Math.cos(a) * C * 0.52, Y + Math.sin(a) * C * 0.52 - hop, a, C * 0.13, INK); for (const [ox, oy] of [[-0.2, 0.13], [0.2, 0.13], [0, -0.12]]) s.disc(X + ox * C, Y + oy * C - hop, C * 0.2, col, 3); s.text(see ? String(c.n) : '?', X, Y - C * 0.02 - hop, C * 0.44, '#fff'); if (c.back) s.text('↩', X, Y - C * 0.55 - hop, C * 0.4, '#fff');
    }
    if (d) { const n = this.amt === 0 ? 1 : this.amt === 1 ? Math.max(1, Math.ceil(d.from.n / 2)) : d.from.n; if (!hov || hov === d.from) s.line([[s.sx(d.from.x), s.sy(d.from.y)], [s.sx(d.p.x), s.sy(d.p.y)]], '#171a2180', 4, [3, 9], 30); s.text(d.from.n < 1 ? 'empty' : `send ${n}`, s.sx(d.p.x), s.sy(d.p.y) - C * 1.35, C * 0.5, '#fff'); }
    s.effects(dt); s.close();
  }
}
export default {
  id: 'feint', name: 'Feint', ground: '#efe3c4', W, H, Sim, Bot, View, bar: 70, start: 'Bluff!', mins: 'About 3 minutes', verb: 'They can see your army coming. They can’t see how big it is.',
  pitch: 'One soldier on the road looks just like thirty. Turn an army round halfway and strike somewhere else.',
  how: [['<path d="M4 18L18 6M18 6h-7M18 6v7"/>', '<b>Drag from a post to another post</b> to send soldiers along the roads.'], ['<path d="M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 18v.1"/>', '<b>Enemy armies show “?”</b> until they fight. You can only read enemy posts next to yours.'], ['<path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3"/>', '<b>Tap your army on the road to turn it back.</b> Then hit the post they emptied to stop you.'], ['<path d="M4 20V10l8-6 8 6v10z"/>', '<b>Take their home to win.</b> After 3 minutes, whoever holds more posts wins.']],
  hints: [
    { id: 'send', when: (v, g) => g.t > 0.8, say: 'Drag from your home to a post nearby', sec: 20 },
    { id: 'share', when: (v, g) => g.t > 12, say: 'Both sides train the same number of soldiers, shared over their posts. Fewer posts means stronger posts', sec: 6 },
    { id: 'turn', when: (v, g, s) => g.t > 25 && g.cols.some((c) => c.team === s.me && !c.back), say: 'Tap your army on the road to turn it back', sec: 7 },
    { id: 'amt', when: (v, g, s) => g.t > 40 && g.held(s.me) > 1, say: 'Choose One, Half or All below. Send one soldier and see if they panic', sec: 8 },
  ],
};
