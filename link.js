// Two players, two copies of the same match. Only orders travel, never the state of the battle: both devices run the same orders on the
// same step, and the rules give the same result everywhere (sim.js). Nothing here touches the page, so node can test it.
import { W, H, TYPES } from './sim.js';

/* ---------- orders as plain data ---------- */
// t = who gave the order. An order only ever reaches that side's own units and base, whatever the other device sends.
const num = (v, a, b) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : null);
export function run(sim, t, cmd) {
  if (!Array.isArray(cmd) || sim.over) return false; const [op, a, b, c, m] = cmd;
  if (op === 'go') {
    const x = num(b, 0.1, W - 0.1), y = num(c, 0.1, H - 0.1); if (x === null || y === null || !Array.isArray(a)) return false;
    const us = sim.units.filter((u) => u.team === t && u.hp > 0 && a.includes(u.id)); if (!us.length) return false; sim.order(us, x, y, false, m !== 0); return true; // m = 0: a plain move
  }
  if (op === 'make') { if (!TYPES.includes(a)) return false; sim.make(t, a); return true; }
  if (op === 'focus') return typeof a === 'string' && sim.focus2(t, a); if (op === 'card') return sim.card(t, a); // openings and secrets
  if (op === 'hit') { // focus fire on one enemy this side can see
    if (!Array.isArray(a) || !Number.isInteger(b)) return false;
    if (b === -1) { const us = sim.units.filter((u) => u.team === t && u.hp > 0 && a.includes(u.id)); if (!us.length) return false; sim.focusBase(us); return true; } // their base
    const e = sim.units.find((q) => q.id === b && q.team !== t && q.hp > 0 && q.seen[t]); if (!e) return false;
    const us = sim.units.filter((u) => u.team === t && u.hp > 0 && a.includes(u.id)); if (!us.length) return false; sim.focus(us, e); return true;
  }
  return false;
}

/* ---------- keeping two copies in step ---------- */
// Time is cut into short turns. Each side announces "these are all my orders up to turn N" a few turns ahead, and nobody runs a turn
// before hearing from the other side. An order given now runs a few turns later on both devices (about a fifth of a second).
export const STEP = 1 / 30, TURN = 2; // steps per turn
const mix = (h, v) => Math.imul(h ^ (v | 0), 16777619) ^ (h >>> 13);
export function digest(sim) { // a fingerprint of the match, to notice if the copies ever differ
  let h = 2166136261; for (const u of sim.units) { h = mix(h, u.id); h = mix(h, u.x * 4096); h = mix(h, u.y * 4096); h = mix(h, u.hp * 64); }
  for (const b of sim.base) h = mix(mix(h, b.hp * 64), b.workers * 8 + b.tech.length + b.cards.length * 64); return h >>> 0;
}
export class Link {
  constructor(sim, me, send, keep = null) { // keep = { entry(side, turn, orders), mark(turn, upto, got) } notes what is needed to come back after a reload
    this.sim = sim; this.me = me; this.send = send; this.keep = keep; this.turn = 0; this.sub = 0; this.delay = 3; this.upto = this.delay; this.wait = [];
    this.mine = new Map(); this.theirs = new Map(); this.got = -1; this.acked = -1; this.peerTurn = 0; this.slack = 9; this.calm = 0; this.peerSlack = null;
    this.sums = new Map(); this.sum = null; this.bad = false; this.heard = false; this.acc = 0; this.stall = 0; this.nag = 0; this.publish();
  }
  order(cmd) { this.wait.push(cmd); }
  publish() {
    const q = []; let n = this.acked; for (let t = this.acked + 1, size = 0; t <= this.upto; t++) { const l = this.mine.get(t); if (l) { size += JSON.stringify(l).length + 8; if (size > 2800 && q.length) break; q.push([t, l]); } n = t; }
    this.send({ n, q, a: this.got, t: this.turn, s: this.slack, h: this.sum });
  }
  receive(m) {
    if (!m || typeof m !== 'object' || !Number.isInteger(m.n) || !Array.isArray(m.q)) return; this.heard = true;
    for (const e of m.q) if (Array.isArray(e) && Number.isInteger(e[0]) && e[0] > this.got && e[0] <= m.n && Array.isArray(e[1])) { this.theirs.set(e[0], e[1]); if (this.keep) this.keep.entry(1 - this.me, e[0], e[1]); }
    if (m.n > this.got) this.got = m.n;
    if (Number.isInteger(m.a) && m.a > this.acked && m.a <= this.upto) { for (let t = this.acked + 1; t <= m.a; t++) if (t < this.turn) this.mine.delete(t); this.acked = m.a; }
    if (Number.isInteger(m.t)) this.peerTurn = Math.max(this.peerTurn, m.t); if (Number.isInteger(m.s)) this.peerSlack = m.s;
    if (Array.isArray(m.h)) { const s = this.sums.get(m.h[0]); if (s !== undefined && s !== m.h[1]) this.bad = true; }
  }
  // advance by real time; step() moves the match one step. Returns false while waiting for the other side.
  advance(dt, step) {
    // the first player is the clock. The second follows it, a little faster or slower. If both tried to catch up the match would speed up
    const rate = this.me ? 1 + Math.max(-0.2, Math.min(0.4, (this.peerTurn + 1 - this.turn) * 0.07)) : 1; this.acc = Math.min(1.5, this.acc + dt * rate); let ok = true, ran = false;
    while (this.acc >= STEP && !this.sim.over) {
      if (this.sub === 0) { if (this.got < this.turn) { ok = false; this.acc = Math.min(this.acc, STEP * 2); break; } this.begin(); this.slack = Math.min(this.slack, this.got - this.turn); }
      step(); ran = true; this.acc -= STEP; if (++this.sub === TURN) { this.sub = 0; this.next(); }
    }
    this.blend = ok ? this.acc / STEP : 1; this.stall = ok || ran ? 0 : this.stall + dt;
    if (!ok && (this.nag += dt) > 0.25) { this.nag = 0; this.publish(); } return ok; // say it again in case the last message was lost
  }
  begin() { // the orders of both sides for this turn, always in the same sequence
    for (const t of [0, 1]) { const l = (t === this.me ? this.mine : this.theirs).get(this.turn); if (l) for (const cmd of l.slice(0, 60)) run(this.sim, t, cmd); }
    this.theirs.delete(this.turn); if (this.turn <= this.acked) this.mine.delete(this.turn);
  }
  // after a reload: the same seed and the same orders lead to the same battle, so play the notes back at full speed
  async replay({ turn, upto, got, log }, step, breathe) {
    this.replaying = true; this.upto = Math.max(this.upto, upto); this.got = got; for (const [side, t, l] of log) (side === this.me ? this.mine : this.theirs).set(t, l);
    for (let last = Date.now(); this.turn < turn && !this.sim.over;) { this.begin(); for (let i = 0; i < TURN; i++) step(); this.next(); if (Date.now() - last > 60) { await breathe(this.turn / turn); last = Date.now(); } }
    this.replaying = false; this.sub = 0; this.slack = 9; this.publish();
  }
  next() {
    this.turn++; if (this.turn % 15 === 0) { // once a second: compare fingerprints, and adjust how far ahead orders are announced
      this.sum = [this.turn, digest(this.sim)]; this.sums.set(...this.sum); this.sums.delete(this.turn - 450);
      if (this.peerSlack !== null && !this.replaying) { if (this.peerSlack < 1) { this.delay = Math.min(14, this.delay + 1); this.calm = 0; } else if (this.peerSlack > 1 && ++this.calm >= 4) { this.delay = Math.max(2, this.delay - 1); this.calm = 0; } } this.slack = 9;
    }
    const to = Math.max(this.upto, this.turn + this.delay);
    if (to > this.upto) { if (this.wait.length) { let k = 0, size = 0; while (k < this.wait.length && k < 40 && (size += JSON.stringify(this.wait[k]).length + 1) < 2200) k++; const l = this.wait.splice(0, Math.max(1, k)); this.mine.set(this.upto + 1, l); if (this.keep) this.keep.entry(this.me, this.upto + 1, l); } this.upto = to; }
    if (this.replaying) return; if (this.keep) this.keep.mark(this.turn, this.upto, this.got); this.publish();
  }
}
