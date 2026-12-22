// "Friend" on the menu: shows who else has the page open, sends and accepts invites, and starts both sides together.
import { lobby, others, self, rid, Net, unfinished, conn, down } from './net.js';
import { MAPS, mapOf } from './sim.js';
const $ = (id) => document.getElementById(id), NAMES = ['One unit', 'Counters', 'Openings', 'Secrets'], MODE = (m) => Number.isInteger(m) && m >= 0 && m < 4, GID = /^b[a-z0-9]{10}$/; // the first letter goes up when the rules or maps change, so an old copy of the page never starts a match with a new one
// a match id whose map is the one chosen (the map is worked out from the id on both devices)
const gidFor = (k) => { for (let i = 0; i < 400; i++) { const g = 'b' + rid(); if (k < 0 || mapOf(g) === k) return g; } return 'b' + rid(); };
const invite = (p) => { const w = p.presence.want; return w && typeof w === 'object' && MODE(w.m) && typeof w.gid === 'string' && GID.test(w.gid) ? w : null; };
export function initLobby({ start, friend, map }) { // map() = the chosen map, or -1 for any // start(net) begins a linked match; friend() says whether Friend is chosen
  let room = null, t0 = performance.now(), want = null, ask = null, note = '', started = false, busy = false;
  const put = (p) => { if (room) room.presence(p).catch(() => {}); };
  lobby().then((r) => { room = r; put({ busy: busy ? 1 : null }); draw(); });
  async function begin(gid, me, m, n = 0, score = null, saved = null) {
    started = true; want = ask = null; put({ want: null, ask: null, busy: 1 }); draw();
    try {
      const name = 'bs-' + gid, rejoin = () => (window.__nojoin ? Promise.reject({ code: 'not_permitted' }) : room.join(name));
      // a separate room for the match; where the platform refuses one, the match runs in the shared lobby room instead
      const r = await rejoin().catch((e) => { if (e?.code === 'not_permitted' || e?.code === 'limit_reached') return null; throw e; });
      start(new Net(r || room, { gid, n, me, m, score, saved, rejoin: r ? rejoin : null, shared: !r }));
    }
    catch (e) { console.error(e); started = false; note = 'The connection failed. Try again.'; put({ busy: null }); draw(); }
  }
  function join(h) { const w = invite(h); if (!w) return; note = ''; ask = { to: h.peer, gid: w.gid, m: w.m, t: Date.now() }; put({ want: null, ask: { to: h.peer, gid: w.gid } }); }
  const hosts = () => (room ? others(room).filter((p) => !p.presence.busy && invite(p)) : []);
  function tick() {
    if (!room || busy || started || conn.state !== 'on') return draw();
    const my = self(room), l = others(room);
    if (want) {
      const j = l.find((p) => p.presence.ask && p.presence.ask.to === my && p.presence.ask.gid === want.gid);
      if (j) { put({ with: { to: j.peer, gid: want.gid } }); return begin(want.gid, 0, want.m); }
      const h = hosts().find((p) => invite(p).m === want.m && p.peer < my); if (h) { want = null; join(h); } // both invited each other: one gives way
    } else if (ask) {
      const h = l.find((p) => p.peer === ask.to), w = h && h.presence.with;
      if (w && w.to === my && w.gid === ask.gid) return begin(ask.gid, 1, ask.m);
      if (!h || (w && w.to !== my) || Date.now() - ask.t > 12000) { ask = null; put({ ask: null }); note = 'They are no longer waiting. Tap a mode to invite them instead.'; }
    }
    draw();
  }
  function draw() {
    if (busy) return; const on = friend(), h = !ask && !want ? hosts()[0] : null, n = room ? others(room).length : 0, D = room && room.direct;
    if (D && on && D.mode === 'idle') room.host(); // on your own website: choosing Friend makes a link to send
    const link = !!(D && D.host && D.code && !n && on); $('flink').classList.toggle('hide', !link); if (link && $('furl').value !== room.url()) $('furl').value = room.url();
    $('friend').classList.toggle('hide', !on && !h); $('fjoin').classList.toggle('hide', !h); if (h) $('fjoin').textContent = `Join their ${NAMES[invite(h).m]} match on ${MAPS[mapOf(invite(h).gid)].name}`;
    for (const b of document.querySelectorAll('.mode')) b.classList.toggle('wait', !!want && want.m === +b.dataset.m);
    const t = started ? 'Starting…' : conn.state === 'connecting' ? (performance.now() - t0 > 8000 ? 'Still connecting…' : 'Connecting…')
      : conn.state === 'off' ? (conn.why === 'elsewhere' ? 'Playing a friend only works when the game is open on claude.ai.'
        : 'This view can’t reach other players. Both of you must be signed in to Claude, and your friend must open the game from an email invite. A public link can’t connect two players.')
      : D ? direct(D, n, h)
      : down() ? 'Reconnecting…'
      : ask ? 'Joining…' : want ? `Waiting for your friend. They open this page, choose Friend, then tap ${NAMES[want.m]}. Tap ${NAMES[want.m]} again to stop.`
        : h ? 'Someone is inviting you.' : note || `Tap a mode to invite. ${n ? `${n === 1 ? '1 other person has' : n + ' other people have'} this page open.` : 'Nobody else has this page open right now.'}`;
    if ($('fmsg').textContent !== t) $('fmsg').textContent = t;
  }
  function direct(D, n, h) {
    if (D.mode === 'failed') return D.why === 'load' ? 'Couldn’t load the connection service. Check your internet, then reload the page.' : 'This browser can’t link to another player. Try another browser.';
    if (!n) {
      if (D.host) return (want ? `Waiting for your friend. Send them this link, and they can join your ${NAMES[want.m]} match.` : 'Send your friend this link. When they open it, you’ll both see each other here.') + (D.why === 'network' ? ' (Reconnecting…)' : '');
      return D.why === 'nobody' ? 'Can’t find your friend yet. Ask them to keep the game open, or to send you a new link.' : 'Connecting to your friend…';
    }
    return ask ? 'Joining…' : want ? `Waiting for your friend to join your ${NAMES[want.m]} match. Tap ${NAMES[want.m]} again to stop.` : h ? 'Your friend is inviting you.' : note || 'Your friend is here. Tap a mode to invite them.';
  }
  setInterval(tick, 300);
  const touch = matchMedia('(pointer: coarse)').matches && navigator.share; $('fcopy').textContent = touch ? 'Share link' : 'Copy link';
  $('fcopy').onclick = async () => {
    const u = $('furl').value; if (!u) return;
    if (touch) { try { await navigator.share({ title: 'Blindside', text: 'Play Blindside with me', url: u }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(u); $('fcopy').textContent = 'Copied!'; setTimeout(() => { $('fcopy').textContent = touch ? 'Share link' : 'Copy link'; }, 1500); } catch { $('furl').select(); }
  };
  $('fjoin').onclick = () => { const h = hosts()[0]; if (h) { want = null; join(h); draw(); } };
  // a match that was running when the page was reloaded or thrown out of memory: go straight back in
  const live = unfinished(); if (live && GID.test(live.gid) && MODE(live.m)) { started = true; lobby().then((r) => { room = r; if (r) { started = false; begin(live.gid, live.me ? 1 : 0, live.m, live.n | 0, live.score, live.saved); } else started = false; }); }
  return {
    pick(m) { // a mode was tapped with Friend chosen
      note = ''; if (conn.state !== 'on' || started) return draw();
      if (want && want.m === m) { want = null; put({ want: null }); return draw(); }
      const h = hosts().find((p) => invite(p).m === m); if (h) { want = null; join(h); } else { ask = null; want = { m, gid: gidFor(map()) }; put({ want, ask: null }); } draw();
    },
    busy(b) { busy = b; if (b) { want = ask = null; put({ busy: 1, want: null, ask: null }); } else { started = false; note = ''; put({ busy: null, with: null, ask: null, want: null }); draw(); } },
    redraw: () => draw(),
  };
}
