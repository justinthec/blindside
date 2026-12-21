// Playing a friend: one of you sends a link, the other opens it, and either taps Play. Uses the same connection as the original game (../net.js).
import { lobby, others, self, rid, Net, conn } from '../net.js';
const GID = /^[a-z0-9]{10}$/;
export function friends({ id, begin, show }) {
  let room = null, want = null, busy = false, note = ''; const put = (p) => room && room.presence(p).catch(() => {});
  lobby().then((r) => { room = r; put({ lab: id }); });
  async function go(gid, me) { busy = true; put({ law: null, lok: me ? gid : null }); want = null; try { const join = () => room.join('lab-' + gid), r = await join().catch(() => null); begin(new Net(r || room, { gid, n: 0, me, m: 0, score: null, rejoin: r ? join : null, shared: !r })); } catch (e) { console.error(e); busy = false; note = 'The connection failed. Try again.'; } }
  function tick() {
    if (busy) return; if (room && conn.state === 'on') {
      const my = self(room), l = others(room).filter((p) => p.presence.lab === id);
      if (want && l.some((p) => p.presence.lok === want)) return go(want, 0);
      const h = l.find((p) => p.presence.law && GID.test(p.presence.law) && (!want || p.peer < my)); if (h) return go(h.presence.law, 1);
    } draw();
  }
  function draw() {
    if (busy) return; const D = room && room.direct, n = room ? others(room).filter((p) => p.presence.lab === id).length : 0; if (D && D.mode === 'idle') room.host();
    const msg = conn.state === 'connecting' ? 'Connecting…' : conn.state === 'off' || (D && D.mode === 'failed') ? 'This browser can’t reach another player right now. Check your internet, then reload.' : n ? 'Your friend is here. Tap Play and you both start.' : D && !D.host ? (D.why === 'nobody' ? 'Can’t find your friend yet. Ask them to keep the game open, or to send a new link.' : 'Connecting to your friend…') : note || 'Send your friend this link. When they open it, you can both start.';
    show({ msg, url: D && D.host && D.code && !n ? room.url() : null, ready: n > 0 && !want, wait: !!want });
  }
  setInterval(tick, 300);
  return { draw, invite() { if (!room || want) return; want = rid(); put({ law: want }); draw(); }, busy(b) { busy = b; if (!b) { want = null; put({ law: null, lok: null }); } }, rematch: (n) => new Net(n.room, { gid: n.gid, n: n.n + 1, me: n.me, m: 0, score: n.score, rejoin: n.rejoin, shared: n.shared }) };
}
