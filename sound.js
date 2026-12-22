// All sound is made here, no files: giant metal robots, plus a drum-and-bass score that heats up with the fight.
// Each mech has its own voice: Blade rings high, Shield clanks low, Cannon booms.
const rnd = (a, b) => a + Math.random() * (b - a);
const GAP = { slash: 0.09, thrust: 0.1, fire: 0.1, strong: 0.09, hit: 0.07, weak: 0.1, back: 0.16, step: 0.07, shell: 0.09, warn: 0.3, drop: 0.12, knock: 0.09 };
// level per sound, set by measuring each one (mech/soundtest.js): explosions on top, then big hits, then swings, footsteps underneath
const LV = { slash: 7.50, thrust: 7.33, fire: 1.30, dash: 1.57, bash: 0.71, lob: 1.45, blast: 1.12, stun: 2.82, kill: 1.20, lost: 1.19, drop: 0.51, warn: 4.07, take: 1.48, taken: 1.74, click: 7.24, start: 0.81, ack: 2.40, attack: 3.59, error: 2.09, plan: 1.27, go: 0.72, count: 0.75, fight: 0.84, win: 0.54, lose: 0.51, voice: 1.38, step: 2.51, hit: 2.82, strong: 2.37, weak: 5.82, back: 2.16, knock: 2.40 };

export class Sound {
  constructor(sfxOn = true, musicOn = true) { this.sfxOn = sfxOn; this.musicOn = musicOn; this.ctx = null; this.last = {}; this.W = 20; this.land = false; this.mode = 'menu'; this.heat = 0; this.beat = 0; this.next = 0; this.paused = false; }
  init() {
    if (this.ctx) { if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older phones */ } // otherwise an iPhone's silent switch mutes the game
    try { this.setup(new AC()); this.ctx.resume?.().catch?.(() => {}); } catch { this.ctx = null; }
  }
  setup(ctx) {
    this.ctx = ctx; const c = ctx, n = c.sampleRate * 2; const G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.16; const clip = c.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1), a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35)); } clip.curve = cv; lim.connect(G(0.85, clip)); clip.connect(c.destination);
    this.sfx = G(this.sfxOn ? 0.9 : 0, lim); this.mus = G(this.musicOn ? 0.3 : 0, lim); this.duck = G(1, this.mus);
    this.noise = c.createBuffer(1, n, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const len = c.sampleRate * 1.3, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const a = ir.getChannelData(k); for (let i = 0; i < len; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; } // a big open arena
    const rv = c.createConvolver(); rv.buffer = ir; rv.connect(G(0.28, this.sfx)); this.wet = rv;
    this.next = 0;
  }
  setSfx(v) { this.sfxOn = v; this.init(); if (this.sfx) this.sfx.gain.value = v ? 0.9 : 0; }
  setMusic(v) { this.musicOn = v; this.init(); if (this.mus) this.mus.gain.value = v ? 0.3 : 0; }
  scene(m) { this.mode = m; this.heat = 0; }

  /* ---- building blocks ---- */
  bus(x, wet = 0.5) { // where on the field it happens, left to right
    const c = this.ctx, g = c.createGain(); g.gain.value = this.lv; if (x !== undefined && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.75, Math.min(0.75, (x / (this.W / 2)) * 0.7)); g.connect(p); p.connect(this.sfx); if (wet) { const w = c.createGain(); w.gain.value = wet; p.connect(w); w.connect(this.wet); } } else { g.connect(this.sfx); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.wet); } } return g;
  }
  shape(g, t, a, v, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  tone(out, type, f0, f1, d, v, at = 0, a = 0.004) { const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + d); this.shape(g, t, a, v, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + a + d + 0.03); }
  air(out, kind, f0, f1, d, v, at = 0, q = 1, a = 0.004) { const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = kind; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + a + d); this.shape(g, t, a, v, d); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + a + d + 0.03); }
  metal(out, f, d, v, at = 0, parts = [1, 1.51, 2.32, 2.91, 4.13]) { parts.forEach((k, i) => this.tone(out, 'sine', f * k * rnd(0.995, 1.005), f * k, d / (1 + i * 0.45), v / (1 + i * 0.5), at, 0.002)); } // struck plate
  thud(out, f, d, v, at = 0) { this.tone(out, 'sine', f * 2.6, f, d, v, at, 0.003); this.tone(out, 'triangle', f * 7, f * 3.5, d * 0.45, v * 0.3, at, 0.002); } // the second layer is what a phone speaker can play
  ok(name) { if (!this.ctx || !this.sfxOn || this.ctx.state === 'closed') return false; const t = this.ctx.currentTime; if (t - (this.last[name] ?? -9) < (GAP[name] || 0.03)) return false; this.last[name] = t; this.lv = LV[name] ?? 1; return true; }

  /* ---- mechs ---- */
  voice(type) { // the mech answers when you pick it
    if (!this.ok('voice')) return; const b = this.bus(undefined, 0.35);
    if (type === 'blade') { this.air(b, 'bandpass', 2500, 7500, 0.16, 0.3, 0, 3); this.metal(b, 1480, 0.5, 0.16, 0.05); this.tone(b, 'square', 880, 1320, 0.06, 0.05, 0.03); }
    else if (type === 'shield') { this.thud(b, 75, 0.2, 0.55); this.metal(b, 290, 0.35, 0.24, 0.01); this.tone(b, 'square', 220, 330, 0.09, 0.06, 0.05); }
    else { this.tone(b, 'sawtooth', 90, 260, 0.18, 0.12); this.air(b, 'bandpass', 900, 2200, 0.05, 0.4, 0.2, 2); this.thud(b, 95, 0.14, 0.45, 0.21); }
  }
  pan(x, z) { return this.land && z !== undefined ? -z : x; }
  step(type, x, team, z) { if (!this.ok('step')) return; const b = this.bus(this.pan(x, z), 0.15), v = (team ? 0.6 : 1) * { blade: 2.6, shield: 1, cannon: 1.8 }[type]; if (type === 'blade') { this.air(b, 'bandpass', 1500, 600, 0.05, 0.07 * v, 0, 2); this.thud(b, 90, 0.06, 0.08 * v); } else if (type === 'shield') { this.thud(b, 48, 0.13, 0.28 * v); this.air(b, 'lowpass', 700, 150, 0.08, 0.1 * v); } else { this.thud(b, 66, 0.07, 0.16 * v); this.air(b, 'bandpass', 2200, 900, 0.035, 0.07 * v, 0, 3); } }
  // what the hit was worth is something you can hear: ring = strong, dull tick = weak, crack + chime = in the back
  hit(e) {
    const x = this.pan(e.u.x, e.u.z), src = e.src.type;
    if (e.back) { if (this.ok('back')) { const b = this.bus(x, 0.7); this.air(b, 'highpass', 3000, 1800, 0.09, 0.5); this.thud(b, 62, 0.28, 0.75); this.metal(b, 1245, 0.65, 0.2); this.tone(b, 'triangle', 1245, 1245, 0.12, 0.14); this.tone(b, 'triangle', 1865, 1865, 0.26, 0.14, 0.06); } return; }
    if (e.m < 1) { if (this.ok('weak')) { const b = this.bus(x, 0.1); this.tone(b, 'triangle', 320, 240, 0.05, 0.16); this.air(b, 'bandpass', 1100, 700, 0.03, 0.14, 0, 4); } return; }
    const strong = e.m > 1; if (!this.ok(strong ? 'strong' : 'hit')) return; const b = this.bus(x, strong ? 0.55 : 0.3), v = strong ? 1 : 0.55;
    if (src === 'blade') { this.air(b, 'highpass', 6000, 2500, 0.12, 0.3 * v); this.metal(b, rnd(900, 1050), 0.4 * v + 0.1, 0.2 * v); }
    else if (src === 'shield') { this.metal(b, rnd(230, 270), 0.35 * v + 0.1, 0.34 * v); this.thud(b, 60, 0.16, 0.5 * v); }
    else { this.air(b, 'lowpass', 3200, 200, 0.32, 0.5 * v); this.thud(b, 52, 0.26, 0.6 * v); }
    if (strong) { this.thud(b, 55, 0.2, 0.5); this.air(b, 'bandpass', 1800, 500, 0.1, 0.4, 0, 0.8); }
  }

  /* ---- everything else ---- */
  play(name, x, z) {
    if (!this.ok(name)) return; x = this.pan(x, z); const B = (w) => this.bus(x, w);
    switch (name) {
      case 'slash': { const b = B(0.25); this.air(b, 'bandpass', rnd(1400, 1800), rnd(5200, 6500), 0.14, 0.34, 0, 1.6, 0.02); break; }
      case 'thrust': { const b = B(0.2); this.air(b, 'bandpass', 500, 1500, 0.14, 0.4, 0, 1.4, 0.03); break; }
      case 'fire': { const b = B(0.6); this.air(b, 'lowpass', 5200, 160, 0.3, 0.7); this.thud(b, 44, 0.32, 0.9); this.tone(b, 'square', 190, 46, 0.12, 0.16); break; }
      case 'dash': { const b = B(0.6); this.air(b, 'bandpass', 700, 7000, 0.3, 0.8, 0, 1, 0.03); this.metal(b, 1760, 0.6, 0.16, 0.1); this.tone(b, 'sawtooth', 160, 900, 0.16, 0.1); break; }
      case 'bash': { const b = B(0.6); this.air(b, 'lowpass', 900, 2600, 0.16, 0.5, 0, 1, 0.05); this.thud(b, 40, 0.4, 0.95, 0.14); this.metal(b, 196, 0.7, 0.4, 0.14); break; }
      case 'lob': { const b = B(0.5); this.air(b, 'lowpass', 3000, 120, 0.3, 0.7); this.thud(b, 50, 0.25, 0.8); this.tone(b, 'sine', 1500, 380, 0.85, 0.12, 0.12, 0.1); break; } // you hear it falling
      case 'blast': { const b = B(0.9); this.air(b, 'lowpass', 4200, 70, 0.9, 1); this.thud(b, 32, 0.8, 1.1); this.air(b, 'highpass', 2500, 4500, 0.25, 0.25); break; }
      case 'stun': { const b = B(0.4); [1568, 1318, 1568, 1318].forEach((f, i) => this.tone(b, 'triangle', f, f * 0.97, 0.09, 0.14, i * 0.09)); break; }
      case 'kill': { const b = B(0.9); this.air(b, 'lowpass', 5000, 60, 0.85, 0.95); this.thud(b, 36, 0.6, 1); this.metal(b, 340, 0.6, 0.18, 0.08); [784, 1175].forEach((f, i) => this.tone(b, 'triangle', f, f, 0.16, 0.16, 0.1 + i * 0.08)); break; } // yours: a bright two-note sting
      case 'lost': { const b = B(0.9); this.air(b, 'lowpass', 3800, 50, 1, 0.95); this.thud(b, 33, 0.7, 1); this.metal(b, 210, 0.8, 0.2, 0.08); [392, 277].forEach((f, i) => this.tone(b, 'sawtooth', f, f * 0.94, 0.24, 0.08, 0.12 + i * 0.16)); break; }
      case 'drop': { const b = B(0.6); this.air(b, 'bandpass', 3200, 500, 0.4, 0.28, 0, 1.2, 0.05); this.thud(b, 42, 0.35, 0.95, 0.42); this.air(b, 'lowpass', 1600, 150, 0.25, 0.4, 0.42); this.metal(b, 260, 0.3, 0.14, 0.43); break; }
      case 'warn': { const b = B(0.2); this.tone(b, 'square', 932, 932, 0.06, 0.09); this.tone(b, 'square', 932, 932, 0.06, 0.09, 0.11); break; }
      case 'take': { const b = B(0.6); this.thud(b, 55, 0.4, 0.7); [392, 523, 784].forEach((f, i) => { this.tone(b, 'sawtooth', f, f, 0.22 + i * 0.12, 0.1, i * 0.1, 0.015); this.tone(b, 'triangle', f, f, 0.3 + i * 0.12, 0.2, i * 0.1, 0.01); }); break; }
      case 'taken': { const b = B(0.6); this.thud(b, 50, 0.4, 0.7); [466, 370, 277].forEach((f, i) => { this.tone(b, 'sawtooth', f, f, 0.22 + i * 0.1, 0.11, i * 0.13, 0.015); this.tone(b, 'square', f / 2, f / 2, 0.22, 0.05, i * 0.13, 0.01); }); break; }
      case 'click': { const b = B(0); this.tone(b, 'triangle', 900, 1300, 0.035, 0.22); this.air(b, 'highpass', 4000, 4000, 0.015, 0.12); break; }
      case 'start': { const b = B(0.8); this.thud(b, 45, 0.6, 1); this.metal(b, 147, 1.6, 0.4); this.air(b, 'bandpass', 600, 5000, 0.5, 0.3, 0, 1, 0.08); break; }
      case 'knock': { const b = B(0.12); this.thud(b, 150, 0.07, 0.5); this.metal(b, rnd(560, 700), 0.16, 0.14); this.air(b, 'bandpass', 2600, 1200, 0.04, 0.2); break; }
      case 'ack': { const b = B(0.1); this.tone(b, 'triangle', 587, 587, 0.05, 0.24); this.tone(b, 'triangle', 880, 880, 0.08, 0.24, 0.055); break; }
      case 'attack': { const b = B(0.2); this.tone(b, 'sawtooth', 587, 587, 0.05, 0.11); this.tone(b, 'sawtooth', 440, 440, 0.05, 0.11, 0.06); this.tone(b, 'sawtooth', 880, 880, 0.12, 0.13, 0.12); break; }
      case 'error': { const b = B(0); this.tone(b, 'square', 175, 165, 0.08, 0.13); this.tone(b, 'square', 147, 139, 0.13, 0.13, 0.1); break; }
      case 'plan': { const b = B(0.8); this.tone(b, 'sine', 880, 110, 0.7, 0.4); this.air(b, 'lowpass', 5000, 200, 0.7, 0.3); break; } // time slowing down
      case 'go': { const b = B(0.7); this.air(b, 'bandpass', 400, 6000, 0.3, 0.45, 0, 1, 0.1); this.thud(b, 40, 0.5, 1, 0.16); [294, 440, 587].forEach((f) => this.tone(b, 'sawtooth', f, f, 0.45, 0.09, 0.16)); break; }
      case 'count': { const b = B(0.6); for (let i = 0; i < 3; i++) { this.thud(b, 70, 0.25, 0.75, i); this.tone(b, 'triangle', 440, 440, 0.1, 0.18, i); } break; }
      case 'fight': { const b = B(0.9); this.thud(b, 42, 0.7, 1.1); this.metal(b, 110, 2.2, 0.45, 0, [1, 1.48, 1.93, 2.56, 3.4, 4.7]); this.tone(b, 'triangle', 880, 880, 0.3, 0.2); break; } // gong
      case 'win': { const b = B(0.8); [[392, 0], [523, 0.14], [659, 0.28], [784, 0.42], [1046, 0.7]].forEach(([f, t], i) => { for (const k of [1, 0.5]) this.tone(b, 'sawtooth', f * k, f * k, i > 3 ? 1.1 : 0.2, 0.1, t, 0.012); this.tone(b, 'triangle', f, f, i > 3 ? 1.3 : 0.25, 0.22, t, 0.01); }); this.thud(b, 45, 0.6, 1, 0.7); break; }
      case 'lose': { const b = B(0.8); [[392, 0], [349, 0.25], [311, 0.5], [233, 0.8]].forEach(([f, t], i) => { this.tone(b, 'sawtooth', f, i > 2 ? f * 0.94 : f, i > 2 ? 1.2 : 0.28, 0.1, t, 0.02); this.tone(b, 'triangle', f / 2, f / 2, i > 2 ? 1.3 : 0.3, 0.22, t, 0.02); }); this.thud(b, 38, 0.8, 0.9, 0.8); break; }
    }
  }

  /* ---- score: 8 bars in D minor. Drums and bass always; more parts join while mechs are hitting each other ---- */
  tick(o = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return; this.land = !!o.land; this.W = (o.land ? o.h : o.w) || 20; const t = this.ctx.currentTime, g = this.duck.gain;
    const want = o.paused ? 0 : o.slow ? 0.35 : 1; if (want !== this.level) { this.level = want; g.setTargetAtTime(want, t, 0.12); }
    this.heat += (Math.min(1, (o.heat || 0) / 3) - this.heat) * 0.02; if (!this.musicOn || o.paused) { this.next = 0; return; }
    if (!this.next || this.next < t - 0.3) this.next = t + 0.06; const S = 60 / 138 / 4; while (this.next < t + 0.16) { this.bar16(this.beat, this.next - t, S, this.mode === 'menu' ? -1 : this.heat, o.danger); this.beat = (this.beat + 1) % 128; this.next += S; }
  }
  bar16(i, at, S, heat, danger) {
    const out = this.duck, s = i % 16, bar = (i / 16) | 0, root = [73.4, 73.4, 58.3, 65.4, 73.4, 87.3, 58.3, 55][bar], menu = heat < 0;
    // low drums
    if (s === 0 || s === 6 || (s === 10 && bar % 2) || (!menu && s === 8 && heat > 0.25)) this.thud(out, 46, 0.22, 0.75, at);
    if (!menu && (s === 4 || s === 12)) { this.air(out, 'bandpass', 1900, 1200, 0.11, 0.34, at, 0.9); this.thud(out, 130, 0.07, 0.25, at); }
    if (bar % 4 === 3 && s >= 12) this.thud(out, 70 + (s - 12) * 16, 0.12, 0.5, at); // fill
    if (!menu && (s % 2 === 0 || heat > 0.45)) this.air(out, 'highpass', 8000, 8000, 0.025, s % 4 === 2 ? 0.16 : 0.07, at);
    // bass
    if ([0, 3, 6, 8, 11, 14].includes(s) && !(menu && s % 2)) this.tone(out, 'sawtooth', root, root, S * 1.5, 0.16, at), this.tone(out, 'sine', root, root, S * 1.8, 0.3, at);
    // koto-like pluck
    const P = [293.7, 349.2, 392, 440, 523.3, 587.3], M = [5, -1, 3, -1, 4, 3, -1, 2, -1, 3, -1, 1, 0, -1, 1, -1], M2 = [3, -1, -1, 4, -1, -1, 5, -1, 3, -1, 2, -1, 1, -1, 2, -1], n = (bar % 4 < 2 ? M : M2)[s];
    if (n >= 0 && (menu ? bar % 2 === 0 || s < 8 : bar >= 2 || heat > 0.2)) { this.tone(out, 'triangle', P[n], P[n], 0.22, 0.15, at, 0.003); this.tone(out, 'square', P[n] * 2, P[n] * 2, 0.07, 0.025, at, 0.002); }
    // brass stabs when it is on
    if (!menu && heat > 0.4 && (s === 0 || s === 6)) for (const k of [2, 3, 4]) this.tone(out, 'sawtooth', root * k, root * k, 0.16, 0.05, at, 0.012);
    if (danger && !menu && s % 8 === 0) this.tone(out, 'square', 587, 554, 0.1, 0.035, at);
  }
}
