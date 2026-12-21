// Finding the other player and talking to them. On claude.ai this uses the page's live room: each player's "presence" carries their
// messages. Opened anywhere else, tabs of the same browser find each other, which is also how it is tested. Everything heard is untrusted.
export const rid = () => Array.from({ length: 10 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[(Math.random() * 36) | 0]).join('');
const ID = rid();
export const heard = { f: null }; // called when a message arrives, so a page in the background can answer it at once
function tabs(name) { // the same calls as the live room, over a BroadcastChannel
  const ch = new BroadcastChannel('bs-' + name), seen = new Map(); let mine = {}, snap = null, open = true;
  const say = (k) => { if (open) ch.postMessage({ k, id: ID, p: mine }); };
  ch.onmessage = ({ data: d }) => { if (d.k === 'bye') seen.delete(d.id); else { seen.set(d.id, { p: d.p, t: Date.now() }); if (d.k === 'hi') say('is'); } snap = null; heard.f?.(); };
  const iv = setInterval(() => { say('is'); for (const [i, q] of seen) if (Date.now() - q.t > 6000) { seen.delete(i); snap = null; } }, 1500); addEventListener('pagehide', () => say('bye')); say('hi');
  return {
    name, leave: async () => { say('bye'); open = false; clearInterval(iv); ch.close(); },
    presence: async (patch) => { mine = { ...mine, ...patch }; for (const k in mine) if (mine[k] === null) delete mine[k]; snap = null; say('is'); },
    peers: () => snap || (snap = [{ peer: ID, sameTab: true, kind: 'viewer', presence: mine }, ...[...seen].map(([peer, q]) => ({ peer, sameTab: false, kind: 'viewer', presence: q.p }))]),
  };
}
let room; // one lobby per page. null when this page cannot connect
// Local addresses only: two tabs of one browser stand in for two players while testing. On claude.ai the page runs on a separate
// address, so this must never kick in there: it would hide that the real room is out of reach.
const LOCAL = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
export const conn = { state: 'connecting', why: '', up: true, since: 0 }; // state: connecting | on | off
const TERMINAL = ['not_granted', 'revoked', 'capability_disabled', 'capability_removed', 'transform_error'];
const fail = (e) => { if (!e || !e.code || TERMINAL.includes(e.code)) { conn.state = 'off'; conn.why = (e && e.code) || 'error'; } };
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
export const lobby = () => room || (room = (async () => {
  const art = /claudeusercontent\.com$|claude\.ai$|claude\.com$/.test(location.hostname); // inside a Claude artifact
  for (let i = 0; i < (art ? 100 : 5) && typeof window.claude?.use !== 'function'; i++) await nap(100); // claude.ai may hand it over a moment after the page starts
  if (typeof window.claude?.use === 'function') {
    const r = await window.claude.use('room').catch(() => null); // can take a long while to say no: the menu says "Connecting…" meanwhile
    if (!r) { conn.state = 'off'; conn.why = 'not_granted'; return null; }
    conn.state = 'on'; conn.since = performance.now();
    r.onConnection((c) => { if (c !== conn.up) { conn.up = c; conn.since = performance.now(); } }, fail); r.onPeers(() => {}, fail);
    return r;
  }
  if (LOCAL && !/[?&]p2p\b/.test(location.search) && typeof BroadcastChannel === 'function') { conn.state = 'on'; return Object.assign(tabs('lobby'), { join: async (n) => tabs(n) }); }
  if (art) { conn.state = 'off'; conn.why = 'elsewhere'; return null; }
  const d = direct(); conn.state = 'on'; const code = linkCode(); if (code) d.dial(code); else if (CODE.test(keep.get() || '')) d.host(); return d;
})().catch((e) => { fail(e); conn.state = 'off'; return null; }));
export const down = () => conn.state === 'on' && !conn.up && performance.now() - conn.since > 2000; // brief drops are normal

// Anywhere else (your own website): a direct link between two browsers. A free public service (PeerJS) introduces them, then they
// talk to each other directly. No accounts. One person hosts and gets a link; whoever opens it is connected to them. It offers the
// same calls as the live room, so the lobby and the match code don't care which one they talk through.
const PJS = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', CODE = /^[a-z0-9]{6}$/;
export const linkCode = () => { const m = /^#vs-([a-z0-9]{6})$/.exec(location.hash); return m ? m[1] : null; };
let pjs = null;
const loadPeer = () => pjs || (pjs = new Promise((ok, no) => { if (window.Peer) return ok(window.Peer); const sc = document.createElement('script'); sc.src = PJS; sc.crossOrigin = 'anonymous'; sc.onload = () => (window.Peer ? ok(window.Peer) : no(new Error('no Peer'))); sc.onerror = () => { pjs = null; no(new Error('load failed')); }; document.head.appendChild(sc); }));
const keep = { get: () => { try { return sessionStorage.getItem('bs-host'); } catch { return null; } }, set: (v) => { try { sessionStorage.setItem('bs-host', v); } catch { /* storage off */ } } };
function direct() {
  const S = { mode: 'idle', code: null, host: false, why: '' }; // mode: idle | hosting | dialing | on | failed
  const rooms = new Map(); let peer = null, conn = null, me = 'p' + rid(), timer = 0;
  const R = (n) => { let r = rooms.get(n); if (!r) rooms.set(n, (r = { mine: {}, theirs: null, here: n === '', snap: null })); return r; };
  const put = (m) => { if (conn && conn.open) try { conn.send(m); } catch { /* closing */ } };
  const hello = () => { for (const [n, r] of rooms) if (r.here) put({ r: n, p: r.mine }); };
  const later = (f, ms) => { clearTimeout(timer); timer = setTimeout(f, ms); };
  function adopt(c) {
    if (conn && conn !== c) try { conn.close(); } catch { /* gone */ }
    conn = c; const up = () => { if (conn !== c) return; S.mode = 'on'; S.why = ''; hello(); };
    c.on('open', up); if (c.open) up();
    c.on('data', (d) => { if (conn !== c || !d || typeof d !== 'object' || typeof d.r !== 'string' || d.r.length > 60) return; const r = R(d.r); r.theirs = d.gone ? null : d.p && typeof d.p === 'object' ? d.p : r.theirs; r.snap = null; heard.f?.(); });
    const down = () => { if (conn !== c) return; conn = null; for (const r of rooms.values()) { r.theirs = null; r.snap = null; } S.mode = S.host ? 'hosting' : 'dialing'; if (!S.host) later(dial, 1500); };
    c.on('close', down); c.on('error', down);
  }
  function dial() { if (!peer || peer.destroyed || S.host || (conn && conn.open)) return; if (peer.disconnected) { try { peer.reconnect(); } catch { /* retry below */ } return later(dial, 2000); } adopt(peer.connect('bs-' + S.code, { reliable: true })); later(() => { if (!conn || !conn.open) dial(); }, 6000); }
  async function open(id) {
    let Peer; try { Peer = await loadPeer(); } catch { S.mode = 'failed'; S.why = 'load'; return; }
    if (peer) try { peer.destroy(); } catch { /* old */ }
    const p = (peer = id ? new Peer(id) : new Peer()); me = id || me;
    p.on('open', (pid) => { if (peer !== p) return; me = pid; S.why = ''; for (const r of rooms.values()) r.snap = null; if (!S.host) dial(); });
    p.on('connection', (c) => { if (peer === p && S.host) adopt(c); });
    p.on('disconnected', () => { if (peer === p && !p.destroyed) later(() => { try { p.reconnect(); } catch { /* next time */ } }, 2000); });
    p.on('error', (e) => {
      if (peer !== p) return; const t = e && e.type;
      if (t === 'unavailable-id') { S.why = 'taken'; later(() => open(id), 2500); } // our own last visit still holds the name for a moment
      else if (t === 'peer-unavailable') { S.why = 'nobody'; later(dial, 3000); }
      else if (t === 'browser-incompatible') { S.mode = 'failed'; S.why = 'browser'; }
      else { S.why = 'network'; later(() => (S.host ? open(id) : dial()), 3000); }
    });
  }
  const shim = (n) => { const r = R(n); return {
    name: n,
    presence: async (patch) => { r.mine = { ...r.mine, ...patch }; for (const k in r.mine) if (r.mine[k] === null) delete r.mine[k]; r.snap = null; if (r.here) put({ r: n, p: r.mine }); },
    peers: () => r.snap || (r.snap = [{ peer: me, isMe: true, sameTab: true, kind: 'viewer', presence: r.mine }, ...(r.theirs && conn ? [{ peer: conn.peer, isMe: false, sameTab: false, kind: 'viewer', presence: r.theirs }] : [])]),
    onPeers: () => () => {}, onConnection: () => () => {}, connected: () => S.mode === 'on',
    leave: async () => { if (!n) return; r.here = false; r.mine = {}; r.snap = null; put({ r: n, gone: 1 }); },
  }; };
  const lob = shim('');
  return Object.assign(lob, {
    direct: S,
    join: async (n) => { const r = R(n); r.here = true; r.snap = null; put({ r: n, p: r.mine }); return shim(n); },
    host() { if (S.mode !== 'idle') return; S.code = CODE.test(keep.get() || '') ? keep.get() : rid().slice(0, 6); keep.set(S.code); S.host = true; S.mode = 'hosting'; open('bs-' + S.code); },
    dial(code) { S.code = code; S.host = false; S.mode = 'dialing'; open(null); },
    url: () => location.origin + location.pathname + location.search + '#vs-' + S.code,
  });
}
export const others = (r) => r.peers().filter((p) => !p.sameTab && p.kind === 'viewer');
export const self = (r) => r.peers().find((p) => p.sameTab)?.peer;

// notes for coming back to a match after the page was reloaded or thrown out of memory (phones do that when you switch apps)
const SID = () => 'bs-live' + (window.__sid || '');
const box = { get: (k) => { try { return sessionStorage.getItem(SID() + k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(SID() + k, v); } catch { /* storage off or full */ } }, drop: () => { try { for (const k of ['', '-t', '-l']) sessionStorage.removeItem(SID() + k); } catch { /* storage off */ } } };
export const GRACE = 60; // seconds a missing player has to come back
export function unfinished() {
  try {
    const i = JSON.parse(box.get('')), t = JSON.parse(box.get('-t')); if (!i || !t || Date.now() - t[3] > GRACE * 1000) { box.drop(); return null; }
    return { ...i, saved: { turn: t[0], upto: t[1], got: t[2], log: (box.get('-l') || '').split('\n').filter(Boolean).map((l) => JSON.parse(l)) } };
  } catch { box.drop(); return null; }
}
// one side of a running match
export class Net {
  constructor(r, info) {
    Object.assign(this, info); this.room = r; this.k = 0; this.peer = null; this.seen = 0; this.last = null; this.gone = null; this.away = 0;
    this.score = Array.isArray(info.score) && info.score.length === 2 ? info.score.map((v) => v | 0) : [0, 0];
    this.log = this.saved ? this.saved.log.map((l) => JSON.stringify(l) + '\n').join('') : '';
    this.notes = { entry: (side, t, l) => { this.log += JSON.stringify([side, t, l]) + '\n'; box.set('-l', this.log); }, mark: (...q) => box.set('-t', JSON.stringify([...q, Date.now()])) };
    this.watch(r);
    this.seed = [...info.gid + info.n].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  }
  // a match room can end after a network hiccup (the platform could not put us back in it): join it again
  watch(r) { if (this.shared) return; r.onPeers?.(() => {}, (e) => { if (r !== this.room || this.ended) return; if (e && TERMINAL.includes(e.code)) return fail(e); if (e?.code !== 'not_permitted' && this.rejoin) this.retry(); }); }
  retry() { if (this.ended) return; this.rejoin().then((r) => { if (this.ended) return r.leave(); this.room = r; this.watch(r); }, () => setTimeout(() => this.retry(), 2000)); }
  open() { const { gid, n, me, m, score } = this; box.set('', JSON.stringify({ gid, n, me, m, score })); box.set('-l', this.log); }
  send(m) { this.room.presence({ gid: this.gid, g: this.me, l: { ...m, r: this.n, k: ++this.k } }).catch((e) => { if (e?.code === 'invalid_argument') console.error('order message refused', e.message); }); } // r: which match of the series, so a rematch never hears the last one
  poll(link) {
    const now = performance.now(), l = this.them(), p = (this.peer && l.find((q) => q.peer === this.peer)) || l.find((q) => q.presence.g === 1 - this.me); // a player who reloaded comes back under a new label
    if (!this.seen) this.seen = now;
    if (!p) { const s = (now - this.seen) / 1000; if (this.peer || this.saved || s > 8) this.away = s; if (s > GRACE) this.gone = 'lost'; return; }
    if (p.peer !== this.peer) this.last = null; this.peer = p.peer; this.seen = now; this.away = 0; if (p.presence.bye) this.gone = 'left';
    const m = p.presence.l; if (m && m !== this.last && m.r === this.n) { this.last = m; link.receive(m); }
  }
  them() { return others(this.room).filter((q) => q.presence.gid === this.gid); } // in the shared lobby others may be playing too
  close() { this.ended = true; box.drop(); }
  async bye() {
    this.close(); try { await this.room.presence({ gid: this.gid, bye: 1 }); await nap(this.shared ? 1500 : 250); } catch { /* already gone */ }
    if (this.shared) this.room.presence({ gid: null, g: null, l: null, bye: null, again: null }).catch(() => {}); else this.room.leave?.().catch(() => {});
  }
  // after a match, in the same room: each side says it wants another, and the next match starts when both have
  again() { this.room.presence({ gid: this.gid, again: this.n + 1 }).catch(() => {}); }
  both() { return this.them().some((q) => q.presence.g === 1 - this.me && q.presence.again === this.n + 1); }
}
