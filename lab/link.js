// Keeps two copies of a match in step: only orders travel, and both sides run the same orders on the same step. The same method as
// ../link.js, but it works with any game that has cmd(team, order), step(dt), nums() and over.
export const STEP = 1 / 30, TURN = 2;
const mix = (h, v) => Math.imul(h ^ (v | 0), 16777619) ^ (h >>> 13);
export const digest = (sim) => { let h = 2166136261; for (const v of sim.nums()) h = mix(h, v * 4096); return h >>> 0; };
export class Link {
  constructor(sim, me, send) {
    Object.assign(this, { sim, me, send, turn: 0, sub: 0, delay: 3, upto: 3, wait: [], mine: new Map(), theirs: new Map(), got: -1, acked: -1, peerTurn: 0, slack: 9, calm: 0, peerSlack: null, sums: new Map(), sum: null, bad: false, acc: 0, stall: 0, nag: 0, blend: 0 });
    this.publish();
  }
  order(cmd) { this.wait.push(cmd); }
  publish() {
    const q = []; let n = this.acked;
    for (let t = this.acked + 1, size = 0; t <= this.upto; t++) { const l = this.mine.get(t); if (l) { size += JSON.stringify(l).length + 8; if (size > 2800 && q.length) break; q.push([t, l]); } n = t; }
    this.send({ n, q, a: this.got, t: this.turn, s: this.slack, h: this.sum });
  }
  receive(m) {
    if (!m || typeof m !== 'object' || !Number.isInteger(m.n) || !Array.isArray(m.q)) return;
    for (const e of m.q) if (Array.isArray(e) && Number.isInteger(e[0]) && e[0] > this.got && e[0] <= m.n && Array.isArray(e[1])) this.theirs.set(e[0], e[1]);
    if (m.n > this.got) this.got = m.n;
    if (Number.isInteger(m.a) && m.a > this.acked && m.a <= this.upto) { for (let t = this.acked + 1; t <= m.a; t++) if (t < this.turn) this.mine.delete(t); this.acked = m.a; }
    if (Number.isInteger(m.t)) this.peerTurn = Math.max(this.peerTurn, m.t); if (Number.isInteger(m.s)) this.peerSlack = m.s;
    if (Array.isArray(m.h)) { const s = this.sums.get(m.h[0]); if (s !== undefined && s !== m.h[1]) this.bad = true; }
  }
  advance(dt, step) { // the first player is the clock; the second follows it, a little faster or slower
    const rate = this.me ? 1 + Math.max(-0.2, Math.min(0.4, (this.peerTurn + 1 - this.turn) * 0.07)) : 1; this.acc = Math.min(1.5, this.acc + dt * rate); let ok = true, ran = false;
    while (this.acc >= STEP && !this.sim.over) {
      if (this.sub === 0) { if (this.got < this.turn) { ok = false; this.acc = Math.min(this.acc, STEP * 2); break; } this.begin(); this.slack = Math.min(this.slack, this.got - this.turn); }
      step(); ran = true; this.acc -= STEP; if (++this.sub === TURN) { this.sub = 0; this.next(); }
    }
    this.blend = ok ? Math.min(1, this.acc / STEP) : 1; this.stall = ok || ran ? 0 : this.stall + dt;
    if (!ok && (this.nag += dt) > 0.25) { this.nag = 0; this.publish(); } return ok;
  }
  begin() {
    for (const t of [0, 1]) { const l = (t === this.me ? this.mine : this.theirs).get(this.turn); if (l) for (const c of l.slice(0, 60)) if (Array.isArray(c) && !this.sim.over) this.sim.cmd(t, c); }
    this.theirs.delete(this.turn); if (this.turn <= this.acked) this.mine.delete(this.turn);
  }
  next() {
    this.turn++; if (this.turn % 15 === 0) {
      this.sum = [this.turn, digest(this.sim)]; this.sums.set(...this.sum); this.sums.delete(this.turn - 450);
      if (this.peerSlack !== null) { if (this.peerSlack < 1) { this.delay = Math.min(14, this.delay + 1); this.calm = 0; } else if (this.peerSlack > 1 && ++this.calm >= 4) { this.delay = Math.max(2, this.delay - 1); this.calm = 0; } } this.slack = 9;
    }
    const to = Math.max(this.upto, this.turn + this.delay);
    if (to > this.upto) { if (this.wait.length) this.mine.set(this.upto + 1, this.wait.splice(0, 40)); this.upto = to; }
    this.publish();
  }
}
