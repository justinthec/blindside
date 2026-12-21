import { Sim, Bot, W, H, R, FORT, WALLS } from './warband.sim.js';
import { INK } from './stage.js';
const TAP = 0.3; // seconds: a second tap within this is a charge, otherwise the first one sends a squad
class View {
  constructor(s) { this.s = s; this.stick = null; this.two = null; this.last = null; this.pend = null; this.keys = new Set(); this.sent = [0, 0]; this.sentT = 0; this.fly = []; }
  top() { const g = this.s.sim, me = this.s.me, f = (t) => `<svg width="17" height="17" viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M2 3h4v3h2V3h4v3h2V3h4v15H2z"/></svg>${Math.max(0, g.fort[t])}`, l = me ? [...g.camps].reverse() : g.camps; return [f(me), `<span style="display:flex;gap:5px">${l.map((c) => `<i style="width:17px;height:17px;border-radius:50%;border:3px solid #fff;background:${c.own < 0 ? 'none' : this.s.side(c.own)}"></i>`).join('')}</span>`, f(1 - me)]; }
  bar() { const g = this.s.sim, me = this.s.me, C = g.cap[me], held = g.band(me).filter((u) => u.post).length, x = C.dead > 0 ? `Captain back in ${Math.ceil(C.dead)}` : C.cool > 0 ? `Charge in ${Math.ceil(C.cool)}` : 'Double-tap: charge'; return `<span class="tip ${C.cool > 0 || C.dead > 0 ? 'off' : ''}">${x}</span>${held ? `<button data-b="call">Call back ${held}</button>` : '<span class="tip">Tap a spot: 3 hold it</span>'}`; }
  press(b) { const g = this.s.sim, me = this.s.me; if (b === 'rush') return this.charge(g.cap[me]); if (b === 'call' || !g.band(me).some((u) => !u.post)) { this.s.act(['call']); this.s.sound('ack'); } else { this.s.act(['stay']); this.s.sound('click'); } }
  charge(p) { const g = this.s.sim, C = g.cap[this.s.me]; if (C.dead > 0) return; if (C.cool > 0) return this.s.sound('error'); this.s.act(['rush', p.x, p.y]); this.s.mark('rush'); }
  // a tap: on your captain, everyone holds (or comes back); on a squad that is holding, it comes back; anywhere else, three go and hold it
  tap(p) {
    const g = this.s.sim, me = this.s.me, C = g.cap[me], l = g.band(me), D = (a) => Math.hypot(a.x - p.x, a.y - p.y); if (p.x < -0.3 || p.y < -0.3 || p.x > W + 0.3 || p.y > H + 0.3) return;
    if (!(C.dead > 0) && D(C) < 0.6) return this.press('stay'); if (l.some((u) => u.post && Math.min(D(u), D(u.post)) < 0.85)) { this.s.act(['back', p.x, p.y]); return this.s.sound('ack'); }
    if (!l.some((u) => !u.post)) return this.s.sound('error'); this.s.act(['post', Math.max(0.3, Math.min(W - 0.3, p.x)), Math.max(0.3, Math.min(H - 0.3, p.y))]); this.s.sound('click'); this.s.mark('post');
  }
  key(k, d) { if ('wasd'.includes(k) || k.startsWith('arrow')) { if (d) this.keys.add(k); else this.keys.delete(k); const h = (a, b) => (this.keys.has(a) || this.keys.has(b) ? 1 : 0); this.steer(h('d', 'arrowright') - h('a', 'arrowleft'), h('s', 'arrowdown') - h('w', 'arrowup'), true); } else if (d && k === ' ') this.press('rush'); else if (d && k === 'e') this.press('stay'); else if (d && k === 'q') this.press('call'); }
  steer(x, y, now) { const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } const f = this.s.me ? -1 : 1, a = Math.round(x * 20) * f, b = Math.round(y * 20) * f; if (a === this.sent[0] && b === this.sent[1]) return; if (!now && a | b && Math.hypot(a - this.sent[0], b - this.sent[1]) < 3) return; if (!now && this.s.now - this.sentT < 0.06) return; this.sent = [a, b]; this.sentT = this.s.now; this.s.act(['stick', a, b]); }
  down(p) {
    const n = this.s.now, L = this.last, dbl = L && n - L.t < TAP && Math.hypot(p.px - L.px, p.py - L.py) < 80; this.last = null; if (dbl) { this.pend = null; this.charge(p); }
    const f = { id: p.id, x: p.px, y: p.py, px: p.px, py: p.py, t: n, moved: false, used: dbl }; if (!this.stick) this.stick = f; else this.two = f; // a second finger can tap while the first one steers
  }
  move(p) { if (this.two?.id === p.id && Math.hypot(p.px - this.two.x, p.py - this.two.y) > 14) this.two.moved = true; const k = this.stick; if (!k || k.id !== p.id) return; k.px = p.px; k.py = p.py; const r = 46, dx = k.px - k.x, dy = k.py - k.y, l = Math.hypot(dx, dy); if (l > r * 1.5) { k.x += dx * (1 - (r * 1.5) / l); k.y += dy * (1 - (r * 1.5) / l); } if (l > 11 || k.moved) { k.moved = true; const m = Math.min(1, l / r) / (l || 1); this.steer(dx * m, dy * m); this.s.mark('steer'); } }
  up(p, off) {
    const f = this.stick?.id === p.id ? this.stick : this.two?.id === p.id ? this.two : null; if (!f) return; if (f === this.two) this.two = null; else { this.stick = null; if (f.moved) this.steer(0, 0, true); }
    if (off || f.moved || f.used || this.s.now - f.t > 0.3) return; this.last = { t: this.s.now, px: p.px, py: p.py }; this.pend = { t: this.s.now, p };
  }
  events(ev) {
    const s = this.s; for (const e of ev) {
      if (e.k === 'shot') s.sound('thrust', e.u.x); else if (e.k === 'hit') s.fx({ k: 'spark', x: e.u.x, y: e.u.y, c: '#fff', n: 5, r: 0.45, s: Math.random() * 6, T: 0.22 });
      else if (e.k === 'die') { s.pop(e.u.x, e.u.y, s.side(e.u.team), e.u.boss ? 1.8 : 0.7, e.u.boss ? 18 : 7); s.sound(e.u.team === s.me ? 'lost' : 'kill', e.u.x); if (e.u.boss) { s.shake = 12; if (!s.demo) s.say(e.u.team === s.me ? 'Your captain is down. The band holds where it stands' : 'Their captain is down. Take the camps!', 2.4); } }
      else if (e.k === 'bash') { s.pop(e.x, e.y, '#fff', 0.8, 7); s.sound('bash', e.x); s.shake = Math.max(s.shake, 4); } else if (e.k === 'rush') s.sound('dash', e.u.x); else if (e.k === 'camp') { s.pop(e.c.x, e.c.y, s.side(e.team), 2, 14); s.sound(e.team === s.me ? 'take' : 'taken'); }
      else if (e.k === 'gun') { s.pop(e.c.x, e.c.y, '#fff', 0.7, 5); s.sound('fire', e.c.x); } else if (e.k === 'boom') { const f = FORT[e.team]; s.pop(f.x + (Math.random() - 0.5) * 1.6, f.y, '#fff', 1, 8); if (e.team === s.me) s.shake = Math.max(s.shake, 5); s.sound('blast'); this.fly.push({ x: f.x, y: f.y, to: FORT[1 - e.team], t: 0, c: s.side(e.team) }); } else if (e.k === 'post' && e.team === s.me) { s.fx({ k: 'ring', x: e.x, y: e.y, r: 1.1, c: '#fff', T: 0.5 }); } else if (e.k === 'wall') { const f = FORT[e.team]; s.pop(f.x, f.y, '#fff', 3, 22); s.shake = 14; s.sound('drop'); if (!s.demo) s.say(e.team === s.me ? 'Part of your fort fell. 3 recruits rush to help!' : 'Part of their fort fell. 3 recruits join them', 2.6); } else if (e.k === 'call' && e.team === s.me) s.fx({ k: 'ring', x: e.u.x, y: e.u.y, r: 3, c: '#fff', T: 0.5 }); else if (e.k === 'back') s.pop(e.u.x, e.u.y, s.side(e.u.team), 1.2);
    }
  }
  heat() { return Math.min(3, this.s.sim.shots.length / 3); }
  verdict(w) { return w ? 'Your guns took their fort apart, stone by stone.' : 'Their guns took your fort apart. Only the side holding more camps can fire: even it up and the guns go quiet.'; }
  draw(dt) {
    const s = this.s, G = s.sim, g = s.g, C = s.C, me = s.me, t = G.t; s.open('#ead09b'); if (this.stick?.moved) this.move({ id: this.stick.id, px: this.stick.px, py: this.stick.py });
    for (let i = 0; i < 22; i++) s.disc(s.sx((i * 4.71) % W), s.sy((i * 6.13) % H), C * (0.05 + (i % 3) * 0.03), '#d9bb80');
    for (const c of G.camps) { const X = s.sx(c.x), Y = s.sy(c.y), r = R.camp * C, col = c.own < 0 ? '#fff' : s.side(c.own); s.disc(X, Y, r, c.own < 0 ? '#ffffff50' : col + '55'); s.ring(X, Y, r, INK, 7); s.ring(X, Y, r, col, 4); if (c.p > 0) s.ring(X, Y, r, s.side(c.by), 10, -Math.PI / 2, Math.min(1, c.p)); }
    for (const [x, y, w, h] of WALLS) { const X = Math.min(s.sx(x), s.sx(x + w)), Y = Math.min(s.sy(y), s.sy(y + h)); s.box(X, Y, w * C, h * C, C * 0.14, '#6d4f2f'); s.box(X, Y - C * 0.14, w * C, h * C, C * 0.14, '#a87b4c', 2.5); }
    for (const q of [0, 1]) { const f = FORT[q], X = s.sx(f.x), Y = s.sy(f.y), hit = t - G.fhit[q] < 0.1, n = Math.max(0, G.fort[q]), c = hit ? '#fff' : s.side(q); s.box(X - C * 1.72, Y - C * 0.55, C * 3.44, C * 1.1, C * 0.14, INK); for (let i = 0; i < R.fort * 2; i++) { const r = (i / 10) | 0, k = i % 10; s.box(X - C * 1.63 + k * C * 0.328, Y + C * 0.17 - r * C * 0.32, C * 0.295, C * 0.285, C * 0.05, i < n ? c : '#3a3f4d'); } } // one block a stone
    for (const c of G.camps) { const X = s.sx(c.x), Y = s.sy(c.y), up = c.own < 0 ? -Math.PI / 2 : Math.atan2(s.sy(FORT[1 - c.own].y) - Y, s.sx(FORT[1 - c.own].x) - X); g.save(); g.translate(X, Y); g.rotate(up); s.box(-C * 0.1, -C * 0.14, C * 0.58, C * 0.28, C * 0.1, INK); g.restore(); s.disc(X, Y, C * 0.24, c.own < 0 ? '#cfc4a8' : s.side(c.own), 3); }
    if (!s.demo) { const G2 = []; for (const u of G.band(me)) if (u.post) { const q = G2.find((o) => Math.hypot(o.x / o.n - u.post.x, o.y / o.n - u.post.y) < 1.3); if (q) { q.x += u.post.x; q.y += u.post.y; q.n++; } else G2.push({ x: u.post.x, y: u.post.y, n: 1 }); if (Math.hypot(u.x - u.post.x, u.y - u.post.y) > 0.8) s.line([s.at(u), [s.sx(u.post.x), s.sy(u.post.y)]], '#ffffffa0', 2.5, [2, 8], 26); } for (const q of G2) { const X = s.sx(q.x / q.n), Y = s.sy(q.y / q.n); s.ring(X, Y, C * 0.95, '#ffffffc0', 2.5); s.text('hold', X, Y + C * 1.18, C * 0.3, '#fff'); } }
    const L = [...G.U].sort((a, b) => (a.boss ? 1 : 0) - (b.boss ? 1 : 0)); for (const u of L) { if (u.boss && u.dead > 0) continue; const [X, Y] = s.at(u), hit = t - u.hurt < 0.08, col = hit ? '#fff' : s.side(u.team), kick = Math.max(0, 1 - (t - u.shot) / 0.12), r = C * (u.boss ? 0.34 : 0.245) * (1 + kick * 0.15);
      if (u.rush > 0) { g.globalAlpha = 0.4; s.line([[X, Y], [X - (u.rx || 0) * C * 0.9 * (me ? -1 : 1), Y - (u.ry || 0) * C * 0.9 * (me ? -1 : 1)]], s.side(u.team), r * 1.6); g.globalAlpha = 1; } 
      if (u.boss && u.team === me && !s.demo) { const q = 1 - u.cool / R.rushCd; s.ring(X, Y, r + 8, '#171a2150', 4); s.ring(X, Y, r + 8, q >= 1 ? '#fff' : '#ffffff90', 4, -Math.PI / 2, Math.max(0.01, q)); }
      if (u.boss) { const w = Math.sin(s.now * 5 + u.id) * C * 0.06; s.line([[X + r * 0.7, Y], [X + r * 0.7, Y - C * 0.95]], INK, 5); g.beginPath(); g.moveTo(X + r * 0.7, Y - C * 0.95); g.lineTo(X + r * 0.7 + C * 0.55, Y - C * 0.76 + w); g.lineTo(X + r * 0.7, Y - C * 0.52); g.closePath(); g.fillStyle = s.side(u.team); g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke(); g.fill(); }
      s.disc(X, Y, r, col, u.boss ? 4 : 2.5); if (u.boss) s.disc(X, Y, r * 0.45, '#fff', 2.5); if (u.hp < u.max && !u.boss) s.disc(X, Y, r * 0.8 * (1 - u.hp / u.max), '#171a2170'); if (u.boss && u.hp < u.max) { s.box(X - C * 0.4, Y + r + 4, C * 0.8, 6, 3, INK); s.box(X - C * 0.4 + 1, Y + r + 5, Math.max(2, (C * 0.8 - 2) * (u.hp / u.max)), 4, 2, '#5fd47f'); } }
    for (const b of G.shots) { const [X, Y] = s.at(b); s.disc(X, Y, C * 0.1, s.side(b.team), 2.5); }
    for (const b of G.balls) { const f = FORT[1 - b.team], q = b.t / R.fly, x = b.x + (f.x - b.x) * q, y = b.y + (f.y - b.y) * q, X = s.sx(x), Y = s.sy(y); s.disc(X, Y, C * 0.12, '#171a2140'); s.disc(X, Y - Math.sin(q * Math.PI) * C * 2, C * 0.17, INK); }
    for (const q of this.fly) { q.t += dt / 0.8; const k = Math.min(1, q.t), x = q.x + (q.to.x - q.x) * k, y = q.y + (q.to.y - q.y) * k; s.box(s.sx(x) - C * 0.17, s.sy(y) - Math.sin(k * Math.PI) * C * 2.5 - C * 0.16, C * 0.34, C * 0.32, C * 0.06, k < 0.5 ? q.c : q.c === s.side(0) ? s.side(1) : s.side(0), 3); } this.fly = this.fly.filter((q) => q.t < 1);
    if (this.pend && s.now - this.pend.t > TAP) { const p = this.pend.p; this.pend = null; if (!G.over) this.tap(p); }
    s.effects(dt); s.close(); const k = this.stick; if (k && k.moved) { s.disc(k.x, k.y, 46, '#ffffff38'); s.ring(k.x, k.y, 46, '#ffffffc0', 3); const dx = k.px - k.x, dy = k.py - k.y, l = Math.hypot(dx, dy) || 1, m = Math.min(46, l) / l; s.disc(k.x + dx * m, k.y + dy * m, 22, '#ffffffe0', 3); }
  }
}
export default {
  id: 'warband', name: 'Warband', ground: '#ead09b', W, H, Sim, Bot, View, bar: 0, tips: true, start: 'Go!', mins: 'About 1½ minutes', verb: 'One thumb drives your captain. The whole band follows.',
  pitch: 'All micro, no selecting. Weave so their shots miss, charge when they bunch up, and send squads to hold the camps while you fight elsewhere.',
  how: [['<circle cx="12" cy="12" r="8"/><circle cx="14" cy="10" r="3"/>', '<b>Drag anywhere to steer.</b> Your band follows and shoots by itself. Shots are slow, so keep moving and they miss.'], ['<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>', '<b>Tap a spot to send 3 to hold it.</b> Tap them again to call them back. Tap your captain to make everyone hold.'], ['<path d="M4 12h14M12 6l6 6-6 6"/>', '<b>Double-tap to charge</b> the nearest enemies.'], ['<path d="M5 21V4h13l-3 4 3 4H5"/>', '<b>Hold more camps than they do and your guns fire.</b> Every hit takes a stone from their fort and adds it to yours. Take them all to win.']],
  hints: [
    { id: 'steer', when: (v, g) => g.t > 0.5, say: 'Put a thumb down anywhere and drag to steer', sec: 14 },
    { id: 'camp', when: (v, g) => g.t > 3, say: 'Stand on a ringed camp to take it. Hold more than they do and your guns fire', sec: 7 },
    { id: 'rush', when: (v, g, s) => g.t > 10 && g.cap[s.me].cool <= 0 && g.U.some((u) => u.team !== s.me && u.hp > 0 && !(u.dead > 0) && Math.hypot(u.x - g.cap[s.me].x, u.y - g.cap[s.me].y) < 3), say: 'Double-tap anywhere to charge them', sec: 8 },
    { id: 'post', when: (v, g, s) => g.t > 20 && g.band(s.me).filter((u) => !u.post).length > 5, say: 'Tap a camp to send 3 of your band to hold it', sec: 9 },
    { id: 'behind', when: (v, g, s) => g.fort[s.me] < 10, say: 'Behind? Even up the camps and their guns go quiet. Hold more, and you win your stones back', sec: 7 },
  ],
};
