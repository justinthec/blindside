// Plays the scenes in lessons.js. "watch": a ghost finger plays them for you, like a trailer. "try": the finger shows the move, and you make it.
const DT = 1 / 30, ease = (k) => (k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k));
export class Reel {
  constructor({ G, S, scenes, mode, load, tick, end }) {
    Object.assign(this, { G, S, scenes, mode, load, tick, end, i: -1, over: false }); const el = (this.el = document.createElement('div')); el.id = 'reel';
    el.innerHTML = `<div class="bars">${scenes.map(() => '<i><b></b></i>').join('')}</div><div class="row"><p role="status"></p><button aria-label="Close">✕</button></div>`; document.getElementById('hud').append(el);
    this.finger = document.createElement('div'); this.finger.id = 'finger'; document.body.append(this.finger); el.querySelector('button').onclick = () => this.stop(false); this.go(0);
  }
  go(i) { this.lift(); if (i >= this.scenes.length) return this.stop(true); this.i = i; this.sc = this.scenes[i]; this.m = { t: 0 }; this.n = 0; this.ready = false; this.after = false; this.wait = 0; this.won = 0; this.act = null; this.loop = 0; this.acc = 0; this.idle = 0; this.since = undefined; this.sim = this.sc.make(this.m); this.view = this.m.view = this.load(this.sim); this.caption(); [...this.el.querySelectorAll('.bars i')].forEach((b, k) => { b.className = k < i ? 'done' : k === i ? 'now' : ''; }); }
  stop(done) { if (this.over) return; this.lift(); this.over = true; this.el.remove(); this.finger.remove(); this.end(done); }
  get step() { return this.sc.steps[this.n]; }
  caption(t) { const s = this.step, w = this.mode === 'watch'; t = t || (this.won ? this.sc.after : s ? (w ? s.say : s.ask || s.say) : this.sc.then || this.sc.after); const p = this.el.querySelector('p'); if (p.textContent !== t) { p.textContent = t; p.classList.remove('in'); void p.offsetWidth; p.classList.add('in'); } }
  at(x, y, down) { this.finger.style.translate = `${x}px ${y}px`; this.finger.className = down ? 'on down' : 'on'; }
  lift() { this.finger.className = ''; if (this.act?.held) { this.view.up?.({ ...this.pt, id: -1 }); this.act.held = false; } }
  put(px, py) { this.pt = { id: -1, ...this.S.map(px, py), px, py, touch: true }; return this.pt; }
  button(b) { const e = document.querySelector(`#bar [data-b="${b}"]`), r = e?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height * 0.6] : null; }
  // one gesture, over `dur` seconds. live: really touch the game. Returns true when it is finished
  gesture(a, s, dt, live) {
    const S = this.S, d = s.do; a.t += dt;
    if (d.press) { const p = this.button(d.press); if (!p) return false; const k = ease(a.t / 0.45); this.at(p[0], p[1] + (1 - k) * 46, a.t > 0.5); if (a.t > 0.62 && live && !a.hit) { a.hit = true; this.view.press(d.press); } return a.t > 0.95; }
    if (d.steer) { const [bx, by] = d.at || [5, 11.2], X = S.sx(bx), Y = S.sy(by), v = d.steer(this.sim, this.m), l = Math.hypot(v[0], v[1]) || 1, k = Math.min(1, a.t / 0.25) * (l < 0.05 ? 0 : 1), x = X + (v[0] / l) * 44 * k, y = Y + (v[1] / l) * 44 * k; if (live) { if (!a.held) { a.held = true; this.view.down(this.put(X, Y)); } this.view.move(this.put(x, y)); } this.at(x, y, true); return live ? s.ok(this.sim, this.m) : a.t > 1.6; }
    if (d.tap) { const q = d.tap(this.sim, this.m); if (!q) return false; const x = S.sx(q[0]), y = S.sy(q[1]), k = ease(a.t / 0.4); this.at(x, y + (1 - k) * 46, a.t > 0.42); if (a.t > 0.5 && live && !a.hit) { a.hit = true; this.view.down(this.put(x, y)); this.view.up(this.pt); } if (d.double) { if (a.t > 0.56 && a.t < 0.66) this.at(x, y, false); if (a.t > 0.7 && live && !a.hit2) { a.hit2 = true; this.view.down(this.put(x, y)); this.view.up(this.pt); } } return a.t > (d.double ? 1 : 0.85); }
    const P = a.pts || (a.pts = d.drag(this.sim, this.m).map(([x, y]) => [S.sx(x), S.sy(y)])), len = P.slice(1).map((p, i) => Math.hypot(p[0] - P[i][0], p[1] - P[i][1])), all = len.reduce((x, y) => x + y, 0), dur = d.dur || Math.max(0.7, Math.min(1.7, all / 230)); let q = ease((a.t - 0.35) / dur) * all, i = 0; while (i < len.length - 1 && q > len[i]) q -= len[i++];
    const k = len[i] ? Math.min(1, q / len[i]) : 0, x = P[i][0] + (P[i + 1][0] - P[i][0]) * k, y = P[i][1] + (P[i + 1][1] - P[i][1]) * k; this.at(x, y, a.t > 0.2 && a.t < dur + 0.6);
    if (live && a.t > 0.25) { if (!a.held && !a.up) { a.held = true; this.view.down(this.put(P[0][0], P[0][1])); } if (a.held) this.view.move(this.put(x, y)); if (a.held && a.t > dur + 0.6) { this.view.up(this.pt); a.held = false; a.up = true; } } return a.t > dur + 0.85;
  }
  frame(dt) { // real seconds
    if (this.over) return; const w = this.mode === 'watch', m = this.m, sc = this.sc, fast = (w ? !this.act : !this.step) ? (typeof sc.speed === 'function' ? sc.speed(this.sim, m) : sc.speed || 1) : 1;
    const p = this.step, still = !w && !this.won && p && !this.touching && this.wait > 0.5 && !p.ok(this.sim, m); // your turn: the match waits for you
    if (!still) this.acc += dt * fast; while (this.acc >= DT) { this.acc -= DT; if (!this.sim.over) { sc.foe?.(this.sim, m, DT); m.t += DT; this.tick(this.sim); } } this.S.k = this.acc / DT; if (this.sim !== this.S.sim) return;
    if (this.won) { this.won += dt; if (this.won > (sc.hold || 2.1)) this.go(this.i + 1); return; }
    if (sc.done(this.sim, m)) { this.won = 0.001; this.lift(); this.act = null; this.caption(); if (!w) this.S.sound('take'); return; }
    if (this.sim.over || (!w && (sc.fail?.(this.sim, m) || this.since > 20))) { this.lift(); const i = this.i; this.i = -1; this.go(i); this.caption(w ? undefined : 'Not quite. Have another go'); this.wait = -1.4; return; }
    if (this.touching) this.since = 0; else if (this.since >= 0) this.since += dt; // 20 s after your last touch with nothing solved: start the scene again
    const s = this.step; if (!s) { this.finger.className = ''; this.caption(); return; }
    if (s.when && !this.ready && !(this.ready = s.when(this.sim, m))) { this.finger.className = ''; if (s.idle) this.caption(s.idle); return; }
    this.wait += dt; if (this.wait < 0) return; this.caption();
    if (!w) { if (this.wait > 0.25 && s.ok(this.sim, m)) { this.next(); return; } if (this.touching) { this.idle = 0; this.loop = 0; this.finger.className = ''; this.act = null; return; } this.idle += dt; if (this.idle < 0.9) return; this.act = this.act || { t: 0 }; if (this.gesture(this.act, s, dt, false)) { this.act = null; this.idle = 0; this.finger.className = ''; } return; }
    if (this.act) { if (this.gesture(this.act, s, dt, true)) { this.lift(); this.act = null; this.after = true; } return; }
    if (this.after) { this.finger.className = ''; if (!s.ok || s.ok(this.sim, m) || s.do.press || s.loose) this.next(); return; } if (this.wait > (s.read ?? 1)) this.act = { t: 0 };
  }
  next() { this.n++; this.ready = false; this.wait = 0; this.act = null; this.after = false; this.idle = 0; this.finger.className = ''; this.m.s = this.m.t; if (this.step && !this.step.when) this.caption(); }
}
