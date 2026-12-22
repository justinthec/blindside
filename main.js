// Screen, controls and frame loop. The rules are in sim.js, the opponent in bot.js.
import { Game, W, H, BR, MAP, MAPS, mapOf, TYPES, BEATS, LOSES, BASES, TECH, CARDS, mult, tile, shut } from './sim.js';
import { Bot } from './bot.js';
import { Sound } from './sound.js';
import { run, Link } from './link.js';
import { Net, GRACE, linkCode, heard } from './net.js';
import { initLobby } from './lobby.js';

const $ = (id) => document.getElementById(id), hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), DT = 1 / 30;
const YOU = '#ffd21f', FOE = '#b45cff', COL = { blade: '#ff4136', cannon: '#2fd35f', shield: '#3d8bff' }, NAME = { blade: 'Fire', cannon: 'Leaf', shield: 'Water' }, INK = '#12141c', PICK = '#3fe6ff'; // picked units are cyan: white is the front plate
const PCOL = ['#c77dff', '#3fd0ff', '#ff8ad1', '#8dff9a']; // a colour for each pair of portals
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('blindside-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('blindside-' + k, JSON.stringify(v)); } catch { /* private window */ } } };
const cv = $('c'), g = cv.getContext('2d'), fog = document.createElement('canvas'), fx = fog.getContext('2d'), audio = new Sound(store.get('sfx', true), store.get('music', true));
let sim, bots = [], playing = false, paused = false, types = false, mode = 0, diff = store.get('diff', 1), acc = 0, last = 0, now = 0, slow = 0, shake = 0, sayT = 0, hudT = 0, st = {}, parts = [], sel = new Set(), mouse = null;
const drags = new Map(); // one for each finger on the board
let C = 40, ox = 0, oy = 0, land = false, dpr = 1, me = 0, net = null, link = null, catching = false, again = false;
const Z = () => Math.min(1, C / 34), many = () => sim.R.cap > 20; // Z: thinner lines on finer maps. many: battles where you command groups, not single units
const side = (t) => (t === me ? YOU : FOE); // you are always yellow, whichever side of the map you are on

/* ---------- map <-> screen: your base is at the bottom, or on the left when the screen is wide ---------- */
// the second player of a linked match sees the map turned round, so both see their own base at the bottom (the map is the same both ways)
const vx = (x) => (me ? W - x : x), vy = (y) => (me ? H - y : y);
const sx = (x, y) => (land ? ox + (H - vy(y)) * C : ox + vx(x) * C), sy = (x, y) => (land ? oy + vx(x) * C : oy + vy(y) * C);
const toMap = (px, py) => { const v = land ? { x: (py - oy) / C, y: H - (px - ox) / C } : { x: (px - ox) / C, y: (py - oy) / C }; return me ? { x: W - v.x, y: H - v.y } : v; };
const turn = (a) => (land ? a + Math.PI / 2 : a) + (me ? Math.PI : 0); // a map direction, as drawn
function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; land = innerWidth > innerHeight * 1.05; const low = land && innerHeight <= 520;
  const s = getComputedStyle($('top')), t = parseFloat(s.top) + 52 || 58, b = low ? 6 : mode === 2 && playing ? 140 : 84, r = low ? 100 : 6, w = innerWidth - 6 - r, h = innerHeight - t - b; C = Math.min(w / (land ? H : W), h / (land ? W : H)); ox = 6 + (w - C * (land ? H : W)) / 2; oy = t + (h - C * (land ? W : H)) * (land ? 0.5 : 0.25);
}
addEventListener('resize', resize);

/* ---------- match ---------- */
function start(t, seed = (Math.random() * 1e9) | 0, skill = diff, n = null) {
  const mi = n ? mapOf(n.gid) : mapPick < 0 ? (Math.random() * MAPS.length) | 0 : mapPick; net = n; me = n ? n.me : 0; mode = +t; types = mode === 1; sim = new Game(mode, seed, undefined, mi); bots = n ? [] : [new Bot(sim, 1, skill)]; link = n ? new Link(sim, me, (m) => n.send(m), n.notes) : null; if (n) n.open(); again = false; dlgOpen = false; playing = true; lob.busy(true); paused = false; acc = last = slow = 0; sel.clear(); drags.clear(); parts = []; st = { kills: 0, lost: 0, hits: 0, back: 0, orders: 0, low: 0, done: new Set(), known: new Set() };
  for (const d of ['menu', 'dlg']) $(d).classList.add('hide'); $('hud').classList.remove('hide');
  const all = '<button data-k="all">Select<br>all</button>'; $('bot').className = mode === 2 ? 'open' : ''; $('hud').dataset.mode = mode;
  $('bot').innerHTML = all + (types ? TYPES.map((k) => `<button class="ty ${k}" data-k="${k}">${NAME[k]}<span></span><em></em></button>`).join('') : mode === 2 ? ['army', 'eco', ...Object.keys(TECH)].map((k) => `<button data-f="${k}"><span></span><small></small></button>`).join('') : mode === 3 ? '<div class="cards"><i>You</i><div></div></div><div class="cards"><i>Them</i><div></div></div>' : '');
  resize(); hud(true); audio.scene('match'); call(MAPS[mi].name); const tip = MODE_TIP[mode], g0 = sim, later = (t, ms) => setTimeout(() => { if (playing && sim === g0) say(t, 5); }, ms); later(MAPS[mi].tip, tip ? 7000 : 1600); if (tip) later(tip, 1500); audio.play('fight'); say('');
}
let mapPick = store.get('mapname', MAPS[0].name); mapPick = mapPick === '?' ? -1 : Math.max(0, MAPS.findIndex((m) => m.name === mapPick)); // -1: any map
const mapLabel = () => { $('map').textContent = `Map: ${mapPick < 0 ? 'Random' : MAPS[mapPick].name}`; };
let friendOn = store.get('friend', false) || !!linkCode(); // opened from a friend's link: Friend is already chosen
function menu() { if (net) net.bye(); net = link = null; me = 0; lob.busy(false); playing = false; paused = false; demo(); $('hud').classList.add('hide'); $('dlg').classList.add('hide'); $('menu').classList.remove('hide'); audio.scene('menu'); opp(); resize(); }
function demo() { sim = new Game(1, 5, undefined, MAPS[mapPick]?.rules.cap <= 16 ? mapPick : 0); bots = [new Bot(sim, 0, 1), new Bot(sim, 1, 1)]; sel.clear(); parts = []; } // two computer players behind the menu
function opp() { for (const b of $('diff').children) b.setAttribute('aria-pressed', b.dataset.d === 'f' ? friendOn : !friendOn && +b.dataset.d === diff); lob.redraw(); }
function call(t) { const c = $('call'); c.textContent = t; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); }
function say(t, sec = 3) { const e = $('say'); if (e.textContent !== t) e.textContent = t; e.classList.toggle('hide', !t); sayT = t ? sec : 0; }
function hud(force) {
  if (!force && now - hudT < 0.1) return; hudT = now; for (const t of [0, 1]) { const n = sim.alive(t ^ me).length, e = $('a' + t); if (t && mode > 1) { if (e.dataset.n !== '?') { e.dataset.n = '?'; e.innerHTML = '<b>? units</b>'; } } else if (sim.cap(0) > 6 || sim.cap(1) > 6) { if (e.dataset.n !== String(n)) { e.dataset.n = n; e.innerHTML = `<b>${n} / ${sim.cap(t ^ me)}</b>`; } } else if (e.dataset.n !== String(n)) { e.dataset.n = n; e.innerHTML = Array.from({ length: Math.max(sim.R.cap, n) }, (_, i) => `<i class="${(t ? i < n : i >= Math.max(sim.R.cap, n) - n) ? 'f' : ''}"></i>`).join(''); } }
  const left = Math.max(0, sim.R.late - sim.t), lastH = sim.hearts(0) === 1 && sim.hearts(1) === 1; $('time').textContent = left ? `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` : eyes(); function eyes() { const o = [me, 1 - me].map((t) => sim.towers.filter((w) => w.own === t).length); return o[0] > o[1] ? 'You hold more: wearing them down' : o[0] < o[1] ? 'They hold more: wearing you down' : lastH ? 'Next hit wins' : 'Crumbling'; } $('time').classList.toggle('hot', left < 20);
  const pk = picked(), ab = $('bot').querySelector('[data-k=all]'), lab = pk.length ? `<b>${pk.length} picked ✕</b>` + (types ? `<span>${TYPES.map((k) => pk.filter((u) => u.type === k).map(() => `<i style="background:${COL[k]}"></i>`).join('')).join('')}</span>` : '') : 'Select<br>all';
  if (ab && ab.dataset.l !== lab) { ab.dataset.l = lab; ab.innerHTML = lab; ab.classList.toggle('on', pk.length > 0); }
  bar();
}
// the buttons for building: which colour next (or the mix, in big battles), what the base works on, or the hidden cards
function bar() {
  const B = sim.base[me], set = (e, h) => { if (e.dataset.h !== h) { e.dataset.h = h; e.innerHTML = h; } }, pips = (n, all, c) => Array.from({ length: all }, (_, i) => `<i style="width:9px;height:9px;border-radius:50%;border:2px solid ${c};background:${i < n ? c : 'none'}"></i>`).join('');
  if (types) for (const u of sim.units) if (u.team !== me && u.seen[me]) st.known.add(u.id); const seen = { blade: 0, cannon: 0, shield: 0 }; if (types) for (const u of sim.units) if (u.team !== me && u.hp > 0 && st.known.has(u.id)) seen[u.type]++; // their colours, as far as you have seen them
  if (types) for (const b of $('bot').querySelectorAll('.ty')) { const k = b.dataset.k, on = B.next === k, n = seen[BEATS[k]]; b.setAttribute('aria-pressed', on); b.classList.toggle('hit', n > 1 && TYPES.every((q) => q === BEATS[k] || seen[q] < n)); set(b.querySelector('span'), `beats <i style="background:${COL[BEATS[k]]}"></i>${n ? ` ×${n}` : ''}`); set(b.querySelector('em'), on ? Array.from({ length: sim.R.hots }, (_, i) => `<i class="${i < sim.heat(me) ? 'f' : ''}"></i>`).join('') : ''); }
  if (mode === 2) for (const b of $('bot').querySelectorAll('[data-f]')) { const f = b.dataset.f, got = B.tech.includes(f) || (f === 'eco' && B.workers >= 4); b.classList.toggle('on', B.focus === f); b.classList.toggle('got', got && B.focus !== f); b.style.setProperty('--p', `${Math.round(100 * (f === 'army' ? B.build : B.prog[f]))}%`); set(b.children[0], f === 'army' ? 'Army' : f === 'eco' ? 'Economy' : TECH[f].name); set(b.children[1], f === 'army' ? 'make units' : f === 'eco' ? `${B.workers} of 4 workers` : got ? 'done' : { long: '18% further', armour: '35% tougher', swift: '30% faster' }[f]); }
  if (mode === 3) { const c = $('bot').querySelectorAll('.cards div'), tag = (l, all) => l.map((k) => `<span>${CARDS[k].name}</span>`).join('') + '<span>?</span>'.repeat(all - l.length); const F = sim.base[1 - me]; set(c[0], B.cards.length ? tag(B.cards, B.cards.length) : 'no cards yet'); set(c[1], F.cards.length ? tag(F.known, F.cards.length) : 'no cards yet');
    const d = sim.deal, e = $('deal'), h = d && d.pick[me] === null && st.chose !== d.end ? `<p>Pick one in secret · ${Math.max(0, Math.ceil(d.end - sim.t))}</p><div>${d.cards.map((k, i) => `<button data-c="${i}"><b>${CARDS[k].name}</b><small>${CARDS[k].does}</small></button>`).join('')}</div>` : ''; e.classList.toggle('hide', !h); const key = h ? d.end + '' : ''; if (e.dataset.key !== key) { e.dataset.key = key; e.innerHTML = h; } else if (h) e.querySelector('p').textContent = `Pick one in secret · ${Math.max(0, Math.ceil(d.end - sim.t))}`; } else $('deal').classList.add('hide');
}
// one hint at a time, each shown until you have done it once
const HINTS = [
  { id: 'move', per: 1, when: () => true, t: () => (many() && ctl === 'sweep' ? 'Drag from a crowd to send the bunch round your finger. A box on empty ground picks more, then tap where they go' : CTL[ctl].tip), done: () => st.orders > 0, art: 1 },
  { id: 'flee', when: () => sim.units.some((u) => u.team === me && u.foe && u.hp < 60), t: 'Losing this one? Swipe it away from the enemy: it runs without stopping to fight', done: () => st.fled, sec: 9 },
  { id: 'build', when: () => types, t: 'Your base builds one colour, faster and faster while you stay on it. Tap a colour to change', done: () => st.built, sec: 12 },
  { id: 'answer', when: () => types && sim.t > 15 && !!$('bot').querySelector('.ty.hit[aria-pressed=false]'), t: 'You have seen what they are building. The button with the white edge beats it', done: () => st.answered, sec: 9 },
  { id: 'open', when: () => mode === 2, t: 'Choose what your base works on: units now, workers to build faster later, or an upgrade', done: () => st.focusSet, sec: 12 },
  { id: 'port', when: () => MAPS[sim.map].portals.length > 0 && sim.t > 14, t: 'Drop units right on a portal to send them through it', done: () => st.port, sec: 9 },
  { id: 'eye', when: () => sim.t > 4, t: 'The eyes light up the dark. Stand on one to take it', done: () => sim.towers.some((w) => w.own === me), sec: 14 },
  { id: 'back', when: () => sim.units.some((u) => u.team === me && u.foe), t: 'The white plate guards the front. Hits from behind do double damage', done: () => st.back > 0, sec: 8 },
  { id: 'group', when: () => sim.t > 18 && mine().length >= 4, t: types ? 'Double-tap a unit to pick up every unit of its colour' : 'Double-tap a unit to pick up every unit touching it', done: () => st.grouped, sec: 10 },
  { id: 'focus', when: () => sim.t > 25 && sim.units.some((u) => u.team !== me && u.hp > 0 && u.seen[me]), t: 'Drag your units onto an enemy to focus fire on it', done: () => st.focused, sec: 9 },
  { id: 'base', when: () => sim.t > 50 && sim.alive(me).length > sim.alive(1 - me).length, t: 'You have more units right now. Drag them onto the enemy base!', done: () => st.took, sec: 9 },
];
function coach(dt) { const hk = (q) => 'h-' + q.id + (q.per ? '-' + ctl : ''), h = HINTS.find((q) => !st.done.has(q.id) && !store.get(hk(q)) && q.when()); st.hint = h; if (!h || (sayT > 0 && st.say !== h.id)) return; if (h.done()) { st.done.add(h.id); store.set(hk(h), 1); st.say = null; say(''); return; } st.hs = st.say === h.id ? st.hs + dt : 0; st.say = h.id; say(typeof h.t === 'function' ? h.t() : h.t, 0.3); if (h.sec && st.hs > h.sec) { st.done.add(h.id); st.say = null; } }

/* ---------- controls ---------- */
// the clump a unit is part of: units next to it, the units next to those, and so on
const clump = (c) => { const out = [c]; for (let i = 0; i < out.length; i++) for (const u of mine()) if (!out.includes(u) && hyp(u.x - out[i].x, u.y - out[i].y) < 1.6) out.push(u); return out; };
const squad = (u) => (many() ? clump(u).filter((q) => hyp(q.x - u.x, q.y - u.y) < 4.5) : [u]); // what a drag takes: one unit, or in big battles the bunch round your finger
const mine = () => sim.alive(me), picked = () => mine().filter((u) => sel.has(u.id));
const at = (x, y, r) => { let b = null, bd = r; for (const u of mine()) { const d = hyp(sx(u.x, u.y) - x, sy(u.x, u.y) - y); if (d < bd) { bd = d; b = u; } } return b; };
const foeAt = (x, y, r = Math.max(many() ? 0 : 26, C * 0.6)) => { let b = null, bd = r; if (many()) return b; for (const u of sim.units) if (u.team !== me && u.hp > 0 && u.seen[me]) { const d = hyp(sx(u.x, u.y) - x, sy(u.x, u.y) - y); if (d < bd) { bd = d; b = u; } } return b; };
// every order is plain data: run at once against the computer, or sent so both devices run it on the same step
const act = (cmd) => (link ? link.order(cmd) : run(sim, me, cmd));
function focus(us, e) { if (!us.length) return; act(['hit', us.map((u) => u.id), e.id]); st.sent = true; parts.push({ k: 'ring', x: e.x, y: e.y, t: 0, T: 0.45, r: 1.1, c: '#ff5a4e' }); st.orders++; st.focused = true; audio.play('attack'); }
// a drop or tap on an enemy you can see focuses fire on it; anywhere else is a move
const onBase = (x, y) => { const b = sim.base[1 - me]; return Math.abs(sx(b.x, b.y) - x) < C * (BR + 0.4) && Math.abs(sy(b.x, b.y) - y) < C * (BR + 0.4); };
function hitBase(us) { if (!us.length) return; const b = sim.base[1 - me]; act(['hit', us.map((u) => u.id), -1]); st.sent = true; parts.push({ k: 'ring', x: b.x, y: b.y, t: 0, T: 0.45, r: 1.6, c: '#ff5a4e' }); st.orders++; st.took = true; audio.play('attack'); }
const aimAt = (us, x, y) => { if (onBase(x, y)) return hitBase(us); const e = foeAt(x, y); if (e) focus(us, e); else send(us, toMap(x, y)); };
function send(us, p) { if (!us.length) return; p.x = clamp(p.x, 0.1, W - 0.1); p.y = clamp(p.y, 0.1, H - 0.1); const E = sim.base[1 - me]; if (hyp(E.x - p.x, E.y - p.y) < BR + 0.6) { p.x = E.x; p.y = E.y; } const flee = sim.fleeing(us, p.x, p.y); for (const [, gx, gy] of sim.plan(us, p.x, p.y)) if (parts.length < 60) parts.push({ k: 'ring', x: gx + 0.5, y: gy + 0.5, t: 0, T: 0.4, r: 0.5, c: flee ? '#fff' : YOU }); act(['go', us.map((u) => u.id), p.x, p.y]); st.sent = true; if (flee) st.fled = true; if (sim.portal(p.x, p.y)) st.port = true; st.orders++; audio.play('ack'); }
// Four control profiles to compare. They share: tap ground or an enemy to send what is picked, double-tap a unit for its group,
// two-finger tap to drop the picks, and holding one unit while a second finger taps others to add them.
const CTL = {
  sweep: { name: 'Sweep', tip: 'Drag a unit to move it. Drag through others to bring them along',
    help: ['Drag a unit to move it. Units your finger slides over come along, except units already walking somewhere. A fast flick moves just the one unit', 'Drag across empty ground to pick several, then tap where they go'] },
  hold: { name: 'Hold', tip: 'A quick drag moves one unit (or your picks). Hold a unit until its ring fills, then drag, to move its group',
    help: ['A quick drag moves just the unit under your finger, or all your picks if it is one of them', 'Hold a unit until its ring fills, then drag: moves your picks, or the units touching it. Let go without dragging to pick that group, then drag any of them to move it', 'Drag across empty ground to pick several'] },
  lasso: { name: 'Lasso', tip: 'Draw round your units (or swipe across them) to pick them, then tap where they go',
    help: ['Draw a loop round units, or swipe a line across them, to pick them', 'Drag a picked unit to move all your picks. Drag any other unit to move just it'] },
  tap: { name: 'Tap', tip: 'Tap units to pick them, then tap where they go. Hold a unit to pick only it',
    help: ['Tap units to pick them, then tap where they go. Tap the ground again to re-send them; the next unit you tap starts a new pick', 'Hold a unit to pick only it', 'Drag anywhere to pick everything in the box'] },
};
const KEYS = Object.keys(CTL), HOLD = 0.32;
const MODE_TIP = [null, 'Your base gets faster while it stays on one colour. Theirs does too: see what they are on, then build what beats it', 'Your base does one thing at a time: Army, Economy or an upgrade. They can’t see which. Look at their base to find out', 'Three times you both pick a hidden card. Fight them to find out what they took'];
let ctl = new URLSearchParams(location.search).get('ctl'); if (!CTL[ctl]) ctl = store.get('ctl', 'sweep'); if (!CTL[ctl]) ctl = 'sweep';
const ctlLabel = () => { $('ctl').textContent = `Controls: ${CTL[ctl].name}`; };
function nextCtl() { ctl = KEYS[(KEYS.indexOf(ctl) + 1) % KEYS.length]; store.set('ctl', ctl); ctlLabel(); audio.play('click'); }
const sticky = () => ctl !== 'sweep'; // picks stay picked after an order
function flash(us) { for (const u of us) { parts.push({ k: 'ring', x: u.x, y: u.y, t: 0, T: 0.35, r: 0.9, c: '#fff' }); for (const v of us) if (v.id > u.id && hyp(u.x - v.x, u.y - v.y) < 1.6) parts.push({ k: 'shot', a: u, b: v, t: 0, T: 0.5, c: '#ffffffd0' }); } }
const ids = (us) => new Set(us.map((u) => u.id));
// what a box or lasso would pick up right now
function inBox(d) { const x0 = Math.min(d.sx, d.x) - C * 0.3, x1 = Math.max(d.sx, d.x) + C * 0.3, y0 = Math.min(d.sy, d.y) - C * 0.3, y1 = Math.max(d.sy, d.y) + C * 0.3; return mine().filter((u) => { const X = sx(u.x, u.y), Y = sy(u.x, u.y); return X > x0 && X < x1 && Y > y0 && Y < y1; }); }
function inLasso(d) {
  const P = d.path; return mine().filter((u) => { const X = sx(u.x, u.y), Y = sy(u.x, u.y); let inside = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[i], [bx, by] = P[j]; if (ay > Y !== by > Y && X < ((bx - ax) * (Y - ay)) / (by - ay) + ax) inside = !inside; }
    if (inside && P.length > 6 && hyp(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < C * 3) return true; // a loop
    for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], l = hyp(bx - ax, by - ay) || 1, q = clamp(((X - ax) * (bx - ax) + (Y - ay) * (by - ay)) / (l * l), 0, 1); if (hyp(ax + (bx - ax) * q - X, ay + (by - ay) * q - Y) < C * 0.5) return true; } // a line across it
    return false; });
}
function tapUnit(d, e) { // a tap on one of your units, in any profile
  const dbl = now - (st.tapT ?? -9) < 0.4 && st.tapU === d.u.id; st.tapT = dbl ? -9 : now; st.tapU = d.u.id;
  if (dbl) { const c = d.u, us = types ? mine().filter((u) => u.type === c.type) : clump(c); sel = ids(us); st.sent = false; flash(us); st.grouped = true; audio.play('plan'); say(types ? `Every ${NAME[c.type].toLowerCase()} picked up. Tap where they go` : `${sel.size} touching units picked up. Tap where they go`, 2.2); return; }
  if (st.sent && !e.shiftKey) { st.sent = false; sel = new Set([d.u.id]); } // the first tap after an order starts a new pick
  else if (!d.touch && !e.shiftKey && ctl !== 'tap') { sel.clear(); sel.add(d.u.id); } else if (sel.has(d.u.id)) sel.delete(d.u.id); else sel.add(d.u.id); audio.play('click');
}
function holdCheck() { // called every frame: a finger held still on a unit
  for (const d of drags.values()) { if (d.k !== 'units' || d.on || d.held || (ctl !== 'hold' && ctl !== 'tap') || now - d.t0 < HOLD) continue; d.held = true; const u = d.u;
    if (ctl === 'tap') { sel = new Set([u.id]); st.sent = false; flash([u]); audio.play('plan'); say('Just this one picked', 1.4); continue; }
    const us = (sel.has(u.id) ? picked() : clump(u)).filter((q) => !taken(q.id, d)); d.set = ids(us); flash(us); audio.play('plan'); }
}
// Every finger on the board has its own drag, so two thumbs can give two orders at once.
const taken = (id, but) => [...drags.values()].some((d) => d !== but && d.on && d.set?.has(id)); // already being dragged by another finger
cv.addEventListener('pointerdown', (e) => {
  audio.init(); if (!playing || paused || sim.over) return; const x = e.clientX, y = e.clientY;
  try { cv.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ } if (e.button === 2) { aimAt(picked(), x, y); return; }
  const u = at(x, y, Math.max(30, C * 0.7)), d = { id: e.pointerId, x, y, sx: x, sy: y, on: false, set: null, touch: e.pointerType !== 'mouse', t0: now, mt: performance.now() };
  if (u) { d.k = 'units'; d.u = u; d.set = new Set((sel.has(u.id) ? [...sel] : [...ids(squad(u))]).filter((i) => i === u.id || !taken(i, d))); } else if (ctl === 'lasso') { d.k = 'lasso'; d.path = [[x, y]]; } else d.k = 'box';
  const o = [...drags.values()][0]; if (o && !o.on && o.k !== 'units' && !u) st.two = now; drags.set(d.id, d); // two still fingers on empty ground: maybe a two-finger tap
});
cv.addEventListener('pointermove', (e) => {
  mouse = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null;
  const d = drags.get(e.pointerId); if (!d) return; const px = d.x, py = d.y, ms = performance.now(), fast = (hyp(e.clientX - px, e.clientY - py) / C) / Math.max(0.004, (ms - d.mt) / 1000) > 10; d.mt = ms; d.x = e.clientX; d.y = e.clientY;
  if (!d.on && hyp(d.x - d.sx, d.y - d.sy) > 12) { d.on = true; st.two = 0; if (d.k === 'units') for (const o of drags.values()) if (o !== d && o.set && o.u !== d.u) o.set.delete(d.u.id); } // this finger takes the unit it started on
  if (d.on && d.k === 'units' && ctl === 'tap' && !d.held) { d.k = 'box'; d.set = null; } // Tap: every drag picks
  if (d.k === 'lasso') { const l = d.path[d.path.length - 1]; if (hyp(d.x - l[0], d.y - l[1]) > 6) d.path.push([d.x, d.y]); }
  if (d.on && (d.k === 'box' || d.k === 'lasso')) d.pre = ids(d.k === 'box' ? inBox(d) : inLasso(d));
  // sweep up units you slide over, but not ones already walking somewhere, not on a fast flick, and never on the way out of a fight: pulling one hurt unit back leaves its friends where they are
  if (d.on && d.k === 'units' && ctl === 'sweep' && !fast && !retreat(d)) { const n = Math.ceil(hyp(d.x - px, d.y - py) / 12) || 1; for (let i = 1; i <= n; i++) { const u = at(px + ((d.x - px) * i) / n, py + ((d.y - py) * i) / n, Math.max(C * 0.45, 15)); if (u && !d.set.has(u.id) && !u.moving && !taken(u.id, d)) { for (const v of squad(u)) if (!taken(v.id, d)) d.set.add(v.id); audio.play('click'); } } }
});
const retreat = (d) => { const p = toMap(d.x, d.y); return !foeAt(d.x, d.y) && sim.fleeing(mine().filter((u) => d.set.has(u.id)), clamp(p.x, 0.1, W - 0.1), clamp(p.y, 0.1, H - 0.1)); }; // would letting go here be a retreat?
cv.addEventListener('pointerup', (e) => {
  audio.init(); const d = drags.get(e.pointerId); drags.delete(e.pointerId); if (!d) return;
  if (st.two) { const tw = now - st.two < 0.45; st.two = 0; drags.clear(); if (tw && playing && !sim.over) { const had = picked().length; sel.clear(); if (had) { audio.play('click'); say('Picks dropped', 1.2); } } return; } // two-finger tap: drop the picks
  if (!playing || sim.over) return;
  if (d.k === 'units') {
    const o = d.on ? null : [...drags.values()].find((q) => q.k === 'units'); // a tap while another finger holds a unit: add it to that finger's group, or take it out
    if (o) { if (o.set.has(d.u.id)) { if (o.u !== d.u) o.set.delete(d.u.id); } else o.set.add(d.u.id); o.chord = true; audio.play('click'); parts.push({ k: 'ring', x: d.u.x, y: d.u.y, t: 0, T: 0.3, r: 0.8, c: '#fff' }); }
    else if (d.on) { aimAt(mine().filter((u) => d.set.has(u.id)), e.clientX, e.clientY); if (ctl === 'sweep') { if (d.touch) sel.clear(); else sel = d.set; } }
    else if (d.held) { if (ctl === 'hold') { sel = d.set; st.sent = false; say(`${sel.size} picked. Tap where they go`, 1.6); } }
    else if (d.chord) { sel = d.set; st.sent = false; }
    else tapUnit(d, e);
  } else if (d.on) { const us = d.k === 'box' ? inBox(d) : inLasso(d); sel = e.shiftKey ? new Set([...sel, ...ids(us)]) : ids(us); st.sent = false; if (sel.size) audio.play('click'); }
  else if (picked().length) { aimAt(picked(), e.clientX, e.clientY); if (d.touch && !sticky()) sel.clear(); }
});
cv.addEventListener('pointercancel', (e) => { drags.delete(e.pointerId); st.two = 0; }); cv.addEventListener('contextmenu', (e) => e.preventDefault());
$('deal').addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-c]'); if (!b || !sim.deal || paused) return; e.preventDefault(); audio.init(); const k = sim.deal.cards[+b.dataset.c]; act(['card', +b.dataset.c]); st.chose = sim.deal.end; audio.play('plan'); say(`${CARDS[k].name}. It starts when they have picked too`, 2.4); hud(true); });
const all = () => { if (picked().length) sel.clear(); else { sel = ids(mine()); st.sent = false; if (sel.size && !st.allHint) { st.allHint = 1; say('Now tap where they should go', 2.5); } } audio.play('click'); };
function pickType(k) { const was = sim.base[me].next; act(['make', k]); st.built = true; if (k !== was) st.answered = sim.t > 15; audio.play('click'); hud(true); }
$('bot').onclick = (e) => { const b = e.target.closest('button'); if (!b || paused || sim.over) return; if (b.dataset.f) { act(['focus', b.dataset.f]); st.focusSet = true; audio.play('click'); hud(true); } else if (b.dataset.k === 'all') all(); else pickType(b.dataset.k); };
addEventListener('keydown', (e) => { if (!playing || e.metaKey || e.ctrlKey || e.repeat) return; const k = e.key.toLowerCase(); if (k === 'escape') pause(); else if (paused || sim.over) return; else if (k === 'a' || k === ' ') { e.preventDefault(); all(); } else if (types && '123'.includes(k)) pickType(TYPES[+k - 1]); });
for (const k of ['pointerup', 'touchend', 'keydown']) addEventListener(k, () => audio.init(), true);
$('ctl').onclick = nextCtl; ctlLabel();
$('map').onclick = () => {
  audio.play('click'); const d = $('dlg'); d.classList.remove('hide'); d.innerHTML = `<div class="card"><h2>Maps</h2><div class="maps" style="margin-top:12px">${MAPS.map((q, i) => `<button data-map="${i}" aria-pressed="${i === mapPick}"><canvas width="${q.w * 6}" height="${q.h * 6}"></canvas>${q.name}<small>${q.rules.cap} units</small></button>`).join('')}<button data-map="-1" aria-pressed="${mapPick < 0}"><span style="font-size:44px;line-height:1.6">?</span>Random<small>any size</small></button></div></div>`;
  d.querySelectorAll('canvas').forEach((c, i) => thumb(c, MAPS[i])); d.querySelector('.maps').onclick = (e) => { const b = e.target.closest('[data-map]'); if (!b) return; e.stopPropagation(); mapPick = +b.dataset.map; store.set('mapname', mapPick < 0 ? '?' : MAPS[mapPick].name); mapLabel(); d.classList.add('hide'); audio.play('click'); if (!playing) { demo(); resize(); } };
}; mapLabel();
const LAND = { '#': '#1b1f2b', h: '#cdbb86', r: '#a89a70', w: '#4f7a68', s: '#8fe3ee', A: '#e8963a', B: '#e8963a', '.': '#7b849c' }, POST = { eye: '#fff', mine: '#ffb81f', gun: '#ff5a4e' };
function thumb(c, q) { const x = c.getContext('2d'); q.rows.forEach((r, j) => [...r].forEach((k, i) => { x.fillStyle = LAND[k]; x.fillRect(i * 6, j * 6, 6, 6); })); const dot = (a, b, k, z) => { x.beginPath(); x.arc(a * 6, b * 6, z, 0, 7); x.fillStyle = k; x.fill(); x.lineWidth = 1.5; x.strokeStyle = INK; x.stroke(); }; const z = q.w / 9; for (const [a, b, k] of q.towers) dot(a, b, POST[k], 3.4 * z); q.portals.forEach((p, i) => p.forEach(([a, b]) => dot(a + 0.5, b + 0.5, PCOL[i % 4], 3.2 * z))); dot(q.w / 2, 1.8 * z, FOE, 5 * z); dot(q.w / 2, q.h - 1.8 * z, YOU, 5 * z); }
$('diff').onclick = (e) => { const d = e.target.dataset.d; if (d === undefined) return; if (d === 'f') friendOn = true; else { friendOn = false; diff = +d; store.set('diff', diff); } store.set('friend', friendOn); opp(); audio.play('click'); };
$('menu').addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (!b) return; audio.init(); if (friendOn) { lob.pick(+b.dataset.m); audio.play('click'); } else start(+b.dataset.m); });
// a linked match: both devices start from the same seed. After a reload, the orders so far are played back at full speed first
async function linked(n) {
  start(n.m, n.seed, 1, n); if (!n.saved) return; catching = true; say('Catching up…', 30);
  await link.replay(n.saved, tick, (f) => new Promise((r) => { say(`Catching up… ${Math.round(f * 100)}%`, 30); setTimeout(r, 0); }));
  for (const u of sim.units) { u.px = u.x; u.py = u.y; } sim.ev.length = 0; catching = false; say(''); hud(true);
}
const lob = initLobby({ start: linked, friend: () => friendOn, map: () => mapPick });
let dlgOpen = false;
function pause() {
  if (!playing || sim.over) return; dlgOpen = !dlgOpen; if (!link) { paused = dlgOpen; last = 0; } $('dlg').classList.toggle('hide', !dlgOpen); if (!dlgOpen) return;
  $('dlg').innerHTML = `<div class="card"><h2>${link ? 'Menu' : 'Paused'}</h2>${link ? '<p class="warn">The match keeps going while this is open</p>' : ''}<p class="ctl">Controls: <b>${CTL[ctl].name}</b></p><ul>${CTL[ctl].help.map((t) => `<li>${t}</li>`).join('')}<li>Tap the ground or an enemy to send your picks. Double-tap a unit to pick ${types ? 'every unit of its colour' : 'it and every unit touching it'}</li><li>Units stop to fight what they meet on the way. Drag them away from an enemy and it becomes a retreat: the path turns white and they run without stopping. Once nobody is close they fight as usual again</li><li>Use both thumbs: each finger can drag its own units at the same time</li><li>${MAPS[sim.map].name}: ${MAPS[sim.map].tip}</li><li>Two-finger tap, or ✕ on the picked button, drops your picks. Hold one unit and tap others with a second finger to add them</li><li>Drop units on an enemy you can see, or on their base, to focus fire on it</li><li>Front plate: no bonus. From behind: double damage</li><li>Losing a heart blasts attackers back and gives you ${free(sim.R.refill)}, up to your limit of ${sim.cap(me)}${mode === 2 ? '. It also costs you two workers' : ''}</li><li>When the clock runs out, both bases lose a heart every ${sim.R.every} seconds, down to one. Whoever holds more eyes wears the other base down until it falls</li><li>Running from a fight gives a short burst of speed. Inside the green ring round your base, units out of the fight mend fast</li></ul><button class="go" data-a="r">Resume</button><div class="two"><button class="alt" data-a="c" style="grid-column:span 2">Switch controls (next: ${CTL[KEYS[(KEYS.indexOf(ctl) + 1) % KEYS.length]].name})</button><button class="alt" data-a="s">Sound: ${audio.sfxOn ? 'on' : 'off'}</button><button class="alt" data-a="m">Music: ${audio.musicOn ? 'on' : 'off'}</button>${link ? '<button class="alt" data-a="q" style="grid-column:span 2">Leave match</button>' : '<button class="alt" data-a="n">Restart</button><button class="alt" data-a="q">Menu</button>'}</div></div>`;
}
$('pause').onclick = pause; document.addEventListener('visibilitychange', () => { if (document.hidden && playing && !paused && !link && !window.__keep) pause(); });
$('dlg').onclick = (e) => { const a = e.target.dataset.a; if (!a) return; audio.init(); if (a === 'r') pause(); else if (a === 'n') start(mode); else if (a === 'g') { again = true; net.again(); e.target.textContent = 'Waiting for them…'; e.target.disabled = true; } else if (a === 'q') { dlgOpen = false; menu(); } else if (a === 'c') { nextCtl(); pause(); pause(); st.done.delete('move'); } else if (a === 's') { audio.setSfx(!audio.sfxOn); store.set('sfx', audio.sfxOn); e.target.textContent = 'Sound: ' + (audio.sfxOn ? 'on' : 'off'); } else { audio.setMusic(!audio.musicOn); store.set('music', audio.musicOn); e.target.textContent = 'Music: ' + (audio.musicOn ? 'on' : 'off'); } };
function finish(why) {
  if (!playing || (!sim.over && !why)) return; playing = false; dlgOpen = false; const w = why ? why === 'gone' : sim.over.w === me, pc = (a, b) => (b ? Math.round((100 * a) / b) : 0) + '%';
  if (net) { if (!why) net.score[w ? 0 : 1]++; net.close(); }
  const head = why === 'gone' ? 'They left' : why === 'bad' ? 'Match stopped' : w ? (st.low >= 1 ? 'Comeback!' : 'You win') : 'You lose';
  const note = why === 'gone' ? '<p>The other player left or lost their connection.</p>' : why === 'bad' ? '<p>The two devices stopped agreeing about the battle, so the match was stopped. Please tell Claude this happened.</p>' : '';
  const series = net && !why ? `<div class="stat"><span>Series</span><b>You ${net.score[0]} – ${net.score[1]} Them</b></div>` : '';
  const again = net ? (why ? '' : '<button class="go" data-a="g">Rematch</button>') : '<button class="go" data-a="n">Play again</button>';
  $('dlg').innerHTML = `<div class="card"><h2 style="background:${w ? YOU : FOE}">${head}</h2>${note}${series}<div class="stat"><span>Enemies destroyed</span><b>${st.kills}</b></div><div class="stat"><span>Units lost</span><b>${st.lost}</b></div><div class="stat"><span>Your hits from behind</span><b>${pc(st.back, st.hits)}</b></div>${again}<button class="alt" data-a="q">Menu</button></div>`; $('dlg').classList.remove('hide'); audio.scene('menu'); audio.play(w ? 'win' : 'lose'); say('');
}

/* ---------- what just happened ---------- */
const snd = (n, o) => audio.play(n, vx(o.x) - W / 2, vy(o.y) - H / 2), vis = (u) => u.team === me || u.seen[me] || sim.over;
const free = (n) => `${n} free unit${n === 1 ? '' : 's'}`;
function events() {
  for (const e of sim.ev.splice(0)) {
    if (!playing || catching) continue; const u = e.u;
    if (e.k === 'shot') { if (!vis(u) && !(e.e.team === me)) continue; parts.push({ k: 'shot', a: u, b: e.e, t: 0, T: 0.13, c: types ? COL[u.type] : side(u.team) }); if (e.e.hp !== undefined && e.e.calm !== undefined) snd('thrust', u); }
    else if (e.k === 'hit') { if (!vis(u)) continue; const big = e.back || e.m > 1; parts.push({ k: 'spark', x: u.x, y: u.y, t: 0, T: 0.25, n: big ? 9 : 4, s: Math.random() * 6, c: '#fff', r: big ? 0.8 : 0.45 }); const m = e.m * (e.back ? 2 : 1); if (m > 1 && now - (u.popT || -9) > 1.1) { u.popT = now; parts.push({ k: 'txt', x: u.x, y: u.y - 0.5, t: 0, T: 0.8, s: '×' + m, c: e.back ? '#fff' : COL[e.src.type] }); } audio.hit({ u: { x: vx(u.x) - W / 2, z: vy(u.y) - H / 2, type: u.type || 'cannon' }, src: { type: e.src.type || 'cannon' }, m: e.m, back: e.back }); if (e.src.team === me) { st.hits++; if (e.back) st.back++; } if (e.back) shake = Math.max(shake, 3); }
    else if (e.k === 'die') { if (u.team !== me) st.kills++; else st.lost++; if (vis(u)) { parts.push({ k: 'ring', x: u.x, y: u.y, t: 0, T: 0.45, r: 1.3, c: types ? COL[u.type] : side(u.team) }, { k: 'spark', x: u.x, y: u.y, t: 0, T: 0.5, n: 14, s: 0, c: side(u.team), r: 1.2 }); shake = Math.max(shake, 6); snd(u.team !== me ? 'kill' : 'lost', u); } }
    else if (e.k === 'dash') { if (vis(u)) { snd('dash', u); parts.push({ k: 'ring', x: u.x, y: u.y, t: 0, T: 0.35, r: 0.8, c: '#ffffffb0' }); } }
    else if (e.k === 'warp') { u.px = u.x; u.py = u.y; if (vis(u) || sim.lit(me, e.x, e.y)) { snd('dash', u); for (const [x, y] of [[e.x, e.y], [u.x, u.y]]) parts.push({ k: 'ring', x, y, t: 0, T: 0.45, r: 1, c: '#c77dff' }); } }
    else if (e.k === 'spawn') { if (u.team === me) { snd('drop', u); parts.push({ k: 'ring', x: u.x, y: u.y, t: 0, T: 0.4, r: 0.9, c: YOU }); } }
    else if (e.k === 'spot') { if (u.team !== me) { parts.push({ k: 'txt', x: u.x, y: u.y - 0.3, t: 0, T: 0.7, s: '!', c: FOE }); if (hyp(u.x - BASES[me].x, u.y - BASES[me].y) < 4.5 && now - (st.warn || -9) > 5) { st.warn = now; audio.play('warn'); } } }
    else if (e.k === 'heart') { const b = BASES[e.team]; parts.push({ k: 'ring', ...b, t: 0, T: 0.7, r: 3.6, c: side(e.team) }, { k: 'ring', ...b, t: 0, T: 0.5, r: 2.4, c: '#fff' }); shake = 16; if (!link) slow = 0.35; snd('blast', b); audio.play(e.team !== me ? 'take' : 'taken'); st.say = null; if (e.team !== me) { st.took = true; say(`You took a heart!${e.n ? ` They got ${free(e.n)}` : ''}`, 2.4); } else { say(e.n ? `You lost a heart. You got ${free(e.n)}: hit back!` : 'You lost a heart. Your army was full, so no free units', 2.6); } st.low = Math.max(st.low, sim.hearts(1 - me) - sim.hearts(me)); }
    else if (e.k === 'tower') { parts.push({ k: 'ring', ...e.w, t: 0, T: 0.6, r: 2.2, c: side(e.team) }); snd(e.team !== me ? 'warn' : 'go', e.w); }
    else if (e.k === 'zap') { if (vis(u) || sim.lit(me, e.w.x, e.w.y)) { parts.push({ k: 'shot', a: e.w, b: u, t: 0, T: 0.18, c: '#ff5a4e' }); snd('fire', e.w); } }
    else if (e.k === 'gate') { audio.play('drop'); call('Gates turn!'); }
    else if (e.k === 'learn' && e.team === me) { audio.play('warn'); say(mode === 2 ? `Their units have ${TECH[e.what].name}: ${TECH[e.what].does.replace('All your', 'their')}` : `They took ${CARDS[e.what].name}`, 3.4); }
    else if (e.k === 'worker' && e.team === me) audio.play('ack'); else if (e.k === 'gain' && e.team === me) { audio.play('take'); say(`${(TECH[e.what] || CARDS[e.what]).name}: ${(mode === 2 ? TECH : CARDS)[e.what].does}`, 3); }
    else if (e.k === 'deal') audio.play('count');
    else if (e.k === 'crumble') { shake = 12; audio.play('blast'); call(e.last ? 'Next hit wins' : sim.crumbled === 1 ? 'Hold more eyes to win' : 'Bases crumble!'); }
    else if (e.k === 'over') { shake = 22; const b = BASES[1 - e.w]; if (b) parts.push({ k: 'ring', ...b, t: 0, T: 1, r: 6, c: side(1 - e.w) }, { k: 'spark', ...b, t: 0, T: 0.9, n: 26, s: 0, c: '#fff', r: 3.5 }); audio.play('blast'); setTimeout(() => finish(), 1500); }
  }
}

/* ---------- drawing ---------- */
const HEART = new Path2D('M0 8.5C-11 0-9.5-9-4.5-9-1.800-9 0-6.8 0-5.2 0-6.8 1.800-9 4.500-9 9.500-9 11 0 0 8.500z');
// fire burns leaf, leaf drinks water, water puts out fire
const ICON = { blade: new Path2D('M1-12C2-6 9-3 9 4 9 9 5 12 0 12-5 12-9 9-9 4-9-1-6-3-5-7-4-3-2-2-1-1 0-5 0-8 1-12zM0 3C-2 5-3 6-3 8-3 10-1.5 11 0 11 1.5 11 3 10 3 8 3 6 2 5 0 3z'), cannon: new Path2D('M-10 11L-7 8C-9 0-4-9 10-11 9 3 1 10-6 9L-9 12zM-6 7.5L5-6 6-5-5 8.500z'), shield: new Path2D('M0-12C4-6 9-1 9 4 9 9 5 12 0 12-5 12-9 9-9 4-9-1-4-6 0-12zM-5 3C-5 6-3 8-1 8.500L-1.500 6.500C-3 6-3.500 5-3.500 3z') };
const disc = (x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); };
function text(s, x, y, size, c) { g.font = `900 ${size}px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size * 0.32; g.strokeStyle = INK; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); }
const box = (x, y, w, h, r, c) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = c; g.fill(); };
function path(pts, c, w, dash) { let a = 0; for (let i = 1; i <= pts.length; i++) if (i === pts.length || hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) > 1.6) { poly(pts.slice(a, i).map(([x, y]) => [sx(x, y), sy(x, y)]), c, w, dash); a = i; } } // a route, broken where it goes through a portal
function poly(pts, c, w, dash) { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.setLineDash(dash || []); g.lineDashOffset = -now * 30; g.stroke(); g.setLineDash([]); }
function unit(u, k) {
  const x = u.px + (u.x - u.px) * k, y = u.py + (u.y - u.py) * k, X = sx(x, y), Y = sy(x, y), dead = u.hp <= 0, r = C * 0.36 * (dead ? Math.max(0, 1 - (sim.t - u.diedT) / 0.4) : 1 + 0.12 * Math.max(0, 1 - (sim.t - u.atkT) / 0.15)), col = types || !playing ? COL[u.type] || side(u.team) : side(u.team), q = Math.max(0, u.hp / u.max), on = sel.has(u.id) || [...drags.values()].some((d) => d.set?.has(u.id) || d.pre?.has(u.id)), f = turn(u.face); const z = Z(); if (r < 1) return;
  if (u.run > sim.t && u.go && !dead) { const mx = sx(u.x, u.y) - sx(u.px, u.py), my = sy(u.x, u.y) - sy(u.px, u.py), l = hyp(mx, my); if (l > 0.01) { const ux = mx / l, uy = my / l, fade = Math.min(1, (u.run - sim.t) * 3); for (const [o, al] of [[1.25, 0.18], [0.65, 0.3]]) { g.globalAlpha = al * fade; disc(X - ux * r * o * 1.4, Y - uy * r * o * 1.4, r + 4, side(u.team)); } g.globalAlpha = 0.85 * fade; for (const o of [-0.55, 0, 0.55]) { const bx = X - ux * r * (1.1 - Math.abs(o) * 0.3) - uy * o * r, by = Y - uy * r * (1.1 - Math.abs(o) * 0.3) + ux * o * r, len = r * (1.6 + ((now * 9 + o * 3) % 1) * 1.0); poly([[bx, by], [bx - ux * len, by - uy * len]], '#fff', 4); } g.globalAlpha = 1; } } // running: speed lines behind it
  if (on) { const rr = r * 1.5 + 1.5 * z * Math.sin(now * 8); g.beginPath(); g.arc(X, Y, rr, 0, 7); g.fillStyle = '#3fe6ff22'; g.fill(); g.lineWidth = 8 * z; g.strokeStyle = INK; g.stroke(); g.lineWidth = 4.5 * z; g.strokeStyle = PICK; g.stroke(); if (many()) { /* no arrows over a crowd */ } else { const ay = Y - rr - 9 - 3 * Math.abs(Math.sin(now * 5)), a = C * 0.17; g.beginPath(); g.moveTo(X - a, ay - a); g.lineTo(X + a, ay - a); g.lineTo(X, ay + a * 0.6); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); g.fillStyle = PICK; g.fill(); } } // picked: ring and arrow
  disc(X, Y, r + 4 * z, side(u.team)); disc(X, Y, r, '#2b3040'); g.save(); g.beginPath(); g.arc(X, Y, r, 0, 7); g.clip(); g.fillStyle = sim.t - u.hurtT < 0.07 ? '#fff' : col; g.fillRect(X - r, Y + r - 2 * r * q, 2 * r, 2 * r * q); g.restore(); // it drains like a tank as it gets hurt
  if (u.type && r > 5.5) { g.save(); g.translate(X, Y); g.scale(r / 17, r / 17); g.fillStyle = INK; g.fill(ICON[u.type], 'evenodd'); g.restore(); }
  g.lineCap = 'round'; g.beginPath(); g.arc(X, Y, r + 6 * z, f - 1.15, f + 1.15); g.lineWidth = 8 * z; g.strokeStyle = INK; g.stroke(); g.lineWidth = 4.5 * z; g.strokeStyle = '#fff'; g.stroke(); // front plate
  if (u.stun > 0) text('★', X, Y - r - 10, C * 0.35, '#fff');
  if (!dead && sim.t - (u.healT ?? -9) < 0.25) for (const o of [0, 0.5]) { const q = (now * 1.2 + o + u.id * 0.37) % 1; g.globalAlpha = 1 - q; text('+', X + (o ? -r * 0.7 : r * 0.7), Y - r * 0.4 - q * C * 0.7, C * 0.36, '#7dff9a'); g.globalAlpha = 1; } // mending
}
function base(t) {
  const b = sim.base[t], X = sx(b.x, b.y), Y = sy(b.x, b.y), s = C * (BR + 0.24), n = sim.hearts(t), hurt = sim.t - (b.hurtT ?? -9) < 0.08; if (b.calm > 0) { g.beginPath(); g.arc(X, Y, s * 1.7, 0, 7); g.lineWidth = 4; g.strokeStyle = '#ffffff90'; g.stroke(); }
  if (t === me && playing) { g.beginPath(); g.arc(X, Y, sim.R.healR * C, 0, 7); g.setLineDash([4, 10]); g.lineDashOffset = -now * 6; g.lineWidth = 2.5; g.strokeStyle = '#7dff9a90'; g.stroke(); g.setLineDash([]); } // where your units mend
  box(X - s - 4, Y - s - 4, 2 * s + 8, 2 * s + 8, 12, INK); box(X - s, Y - s, 2 * s, 2 * s, 9, hurt ? '#fff' : n ? side(t) : '#3a4054'); const hh = C * (BR + 0.24) * 1.35, h = (hh / 40) * 1.02, part = b.hp / sim.R.heart - (n - 1);
  for (let i = 0; i < sim.R.hearts; i++) { const hx = X + (i - 1) * hh * 0.45, hy = Y + (i === 1 ? hh * 0.16 : -hh * 0.14); g.save(); g.translate(hx, hy); g.scale(h, h); g.fillStyle = '#12141c55'; g.fill(HEART); if (i < n) { if (i === n - 1) { g.beginPath(); g.rect(-12, 10 - 20 * part, 24, 22); g.clip(); } g.fillStyle = INK; g.fill(HEART); } g.restore(); }
  if (mode === 2 && playing && t !== me) { const w = b.saw; text(w ? `${w.workers} worker${w.workers === 1 ? '' : 's'} · ${w.focus === 'army' ? 'making units' : w.focus === 'eco' ? 'economy' : TECH[w.focus].name}${sim.t - w.t > 2 ? ` (${Math.round(sim.t - w.t)}s ago)` : ''}` : 'What are they building?', X, Y + s + 14, 13.5, '#fff'); }
  if (mode === 2 && playing && t === me && b.focus !== 'army') { box(X - s, Y + s + 7, 2 * s, 8, 4, INK); box(X - s + 1.5, Y + s + 8.5, Math.max(5, (2 * s - 3) * b.prog[b.focus]), 5, 2.5, '#ffb81f'); }
  else if (t === me && playing && sim.alive(me).length < sim.cap(me) && sim.t < sim.R.stop) { box(X - s, Y + s + 7, 2 * s, 8, 4, INK); box(X - s + 1.5, Y + s + 8.5, Math.max(5, (2 * s - 3) * b.build), 5, 2.5, types ? COL[b.next] : '#fff'); } // next unit
}
function draw(k, dt) {
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#161922'; g.fillRect(0, 0, innerWidth, innerHeight); if (shake > 0.3) g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake *= Math.exp(-dt * 9);
  const MW = C * (land ? H : W), MH = C * (land ? W : H); g.save(); g.beginPath(); g.roundRect(ox, oy, MW, MH, 10); g.clip(); g.fillStyle = '#7b849c'; g.fillRect(ox, oy, MW, MH);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = Math.min(sx(x, y), sx(x + 1, y + 1)), Y = Math.min(sy(x, y), sy(x + 1, y + 1)); if ((x + y) % 2) { g.fillStyle = '#737c94'; g.fillRect(X, Y, C + 0.5, C + 0.5); } }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = MAP[y][x]; if (k !== 'w' && k !== 's') continue; const X = Math.min(sx(x, y), sx(x + 1, y + 1)), Y = Math.min(sy(x, y), sy(x + 1, y + 1)), q = (now * 0.35 + ((x * 7 + y * 13) % 10) / 10) % 1; g.fillStyle = k === 'w' ? '#456d5d' : '#5fc6d6'; g.fillRect(X, Y, C + 0.5, C + 0.5); if ((x * 3 + y * 5) % 4 < 2) { g.globalAlpha = 1 - q; if (k === 'w') disc(X + C * (0.3 + ((x * 5 + y) % 4) * 0.12), Y + C * 0.6, C * 0.12 * (0.4 + q), '#7fa48f'); else text('+', X + C * 0.5, Y + C * (0.8 - q * 0.6), C * 0.5, '#fff'); g.globalAlpha = 1; } } // swamp bubbles, springs heal
  for (const w of sim.towers) { const X = sx(w.x, w.y), Y = sy(w.x, w.y); disc(X, Y, C * sim.R.takeR, w.own < 0 ? '#5b637a99' : side(w.own) + '55'); }
  const own = sim.units.filter((u) => u.team === me), foes = sim.units.filter((u) => u.team !== me && vis(u));
  for (const u of [...own, ...foes]) unit(u, k);
  // fog: everything you cannot see is dark
  if (!sim.over) { const q = 108 / W, fw = (land ? H : W) * q, fh = (land ? W : H) * q; if (fog.width !== fw || fog.height !== fh) { fog.width = fw; fog.height = fh; } fx.globalCompositeOperation = 'source-over'; fx.clearRect(0, 0, fw, fh); fx.fillStyle = '#0d1018d8'; fx.fillRect(0, 0, fw, fh); fx.globalCompositeOperation = 'destination-out'; for (const [x, y, r] of sim.E[me]) { const X = (land ? H - vy(y) : vx(x)) * q, Y = (land ? vx(x) : vy(y)) * q, G = fx.createRadialGradient(X, Y, (r - 0.5) * q, X, Y, (r + 0.15) * q); G.addColorStop(0, '#000'); G.addColorStop(1, '#0000'); fx.fillStyle = G; fx.beginPath(); fx.arc(X, Y, (r + 0.15) * q, 0, 7); fx.fill(); } g.imageSmoothingEnabled = true; g.drawImage(fog, ox, oy, MW, MH); }
  const EDGE = [[0, -1, 0, 0, 1, 0], [1, 0, 1, 0, 1, 1], [0, 1, 0, 1, 1, 1], [-1, 0, 0, 0, 0, 1]], left = MAPS[sim.map].doors ? sim.R.door - (sim.t % sim.R.door) : 9;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = MAP[y][x]; if (k !== 'h' && k !== 'r' && k !== 'A' && k !== 'B') continue; const X = Math.min(sx(x, y), sx(x + 1, y + 1)), Y = Math.min(sy(x, y), sy(x + 1, y + 1));
    if (k === 'h') { g.fillStyle = '#e8cf8a48'; g.fillRect(X, Y, C + 0.5, C + 0.5); g.lineCap = 'butt'; for (const [nx, ny, a0, b0, a1, b1] of EDGE) { const o = tile(x + nx, y + ny); if (o === 'h' || o === 'r') continue; for (const [w, c] of [[7 * Z(), '#4b3f26'], [3.5 * Z(), '#ecd79c']]) { g.beginPath(); g.moveTo(sx(x + a0, y + b0), sy(x + a0, y + b0)); g.lineTo(sx(x + a1, y + b1), sy(x + a1, y + b1)); g.lineWidth = w; g.strokeStyle = c; g.stroke(); } } } // a cliff: a dark and a light edge
    else if (k === 'r') { g.fillStyle = '#e8cf8a26'; g.fillRect(X, Y, C + 0.5, C + 0.5); let ux = 0, uy = 0; for (const [nx, ny] of EDGE) if (tile(x + nx, y + ny) === 'h') { ux = nx; uy = ny; } const a = turn(Math.atan2(uy, ux)), mx = X + C / 2, my = Y + C / 2; for (const o of [-0.24, 0.02, 0.28]) poly([[mx + Math.cos(a) * C * (o - 0.1) - Math.sin(a) * C * 0.24, my + Math.sin(a) * C * (o - 0.1) + Math.cos(a) * C * 0.24], [mx + Math.cos(a) * C * (o + 0.08), my + Math.sin(a) * C * (o + 0.08)], [mx + Math.cos(a) * C * (o - 0.1) + Math.sin(a) * C * 0.24, my + Math.sin(a) * C * (o - 0.1) - Math.cos(a) * C * 0.24]], '#ecd79c', 3 * Z()); } // a ramp, pointing up
    else { const s = shut(k), warn = left < 3 && Math.sin(now * 14) > 0; g.fillStyle = s ? '#2a2430' : '#e8963a22'; g.fillRect(X, Y, C + 0.5, C + 0.5); if (s) for (const o of [0.2, 0.5, 0.8]) box(X + C * o - C * 0.08, Y + 2, C * 0.16, C - 4, 3, warn ? '#fff' : '#e8963a'); else { g.lineWidth = 3; g.strokeStyle = warn ? '#fff' : '#e8963a'; g.setLineDash([5, 5]); g.strokeRect(X + 3, Y + 3, C - 6, C - 6); g.setLineDash([]); } } // a gate; it flashes before it turns
  }
  MAPS[sim.map].portals.forEach((pr, pi) => { for (const [x, y] of pr) { const X = sx(x + 0.5, y + 0.5), Y = sy(x + 0.5, y + 0.5), c = PCOL[pi % 4]; disc(X, Y, C * 0.46, '#12141cc0'); g.lineWidth = 4 * Z(); for (let i = 0; i < 3; i++) { const a = now * (2 + i) * (i % 2 ? -1 : 1); g.beginPath(); g.arc(X, Y, C * (0.18 + i * 0.13), a, a + 4.2); g.strokeStyle = c; g.stroke(); } } }); // portals, each pair its own colour
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (MAP[y][x] === '#') { const X = Math.min(sx(x, y), sx(x + 1, y + 1)), Y = Math.min(sy(x, y), sy(x + 1, y + 1)); g.fillStyle = '#12141c'; g.fillRect(X, Y, C + 0.5, C + 0.5); g.fillStyle = '#3b4258'; g.fillRect(X, Y - C * 0.12, C + 0.5, C * 0.92); }
  g.restore();
  for (const w of sim.towers) { const here = sim.units.some((u) => u.hp > 0 && vis(u) && hyp(u.x - w.x, u.y - w.y) < 0.75), v = Math.max(C, 22), X = sx(w.x, w.y), Y = sy(w.x, w.y) - (here ? v * 0.72 : 0), c = w.own < 0 ? '#fff' : side(w.own), s = v * 0.3; g.strokeStyle = INK; g.fillStyle = c; g.lineWidth = 4; g.lineJoin = 'round';
    if (w.k === 'eye') { g.beginPath(); g.moveTo(X - s, Y); g.quadraticCurveTo(X, Y - s * 1.35, X + s, Y); g.quadraticCurveTo(X, Y + s * 1.35, X - s, Y); g.stroke(); g.fill(); disc(X, Y, s * 0.4, INK); }
    else if (w.k === 'mine') { g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.52; g[i ? 'lineTo' : 'moveTo'](X + Math.cos(a) * s * 1.1, Y + Math.sin(a) * s * 1.1); } g.closePath(); g.stroke(); g.fill(); disc(X, Y, s * 0.62, '#ffb81f'); text('$', X, Y + 0.5, s * 1.05, INK); }
    else { const f = sim.units.find((u) => u.hp > 0 && w.own >= 0 && u.team !== w.own && vis(u) && hyp(u.x - w.x, u.y - w.y) < sim.R.gunR), a = f ? Math.atan2(sy(f.x, f.y) - Y, sx(f.x, f.y) - X) : -1.57; poly([[X, Y], [X + Math.cos(a) * s * 1.5, Y + Math.sin(a) * s * 1.5]], INK, s * 0.95); poly([[X, Y], [X + Math.cos(a) * s * 1.4, Y + Math.sin(a) * s * 1.4]], '#ff5a4e', s * 0.5); disc(X, Y, s * 0.95, INK); disc(X, Y, s * 0.72, c); if (w.own >= 0) { g.beginPath(); g.arc(X, sy(w.x, w.y), sim.R.gunR * C, 0, 7); g.setLineDash([3, 9]); g.lineWidth = 2; g.strokeStyle = side(w.own) + '90'; g.stroke(); g.setLineDash([]); } }
    if (w.p > 0 && (w.by === me || sim.lit(me, w.x, w.y))) { g.beginPath(); g.arc(X, sy(w.x, w.y), C * Math.max(0.58, sim.R.takeR * 0.95), -1.57, -1.57 + w.p * 6.28); g.lineWidth = 5; g.strokeStyle = side(w.by); g.stroke(); } }
  base(0); base(1);
  if (playing) for (const m of sim.mem[me]) { const a = clamp(1 - (sim.t - m.t) / 14, 0, 1), X = sx(m.x, m.y), Y = sy(m.x, m.y); g.globalAlpha = 0.25 + a * 0.6; g.beginPath(); g.arc(X, Y, C * 0.36, 0, 7); g.setLineDash([5, 5]); g.lineWidth = 3; g.strokeStyle = types ? COL[m.type] : FOE; g.stroke(); g.setLineDash([]); text('?', X, Y, C * 0.42, types ? COL[m.type] : FOE); g.globalAlpha = 1; } // where you last saw one
  if (playing && !sim.over) {
    for (const e of new Set(own.filter((u) => u.hp > 0 && u.mark).map((u) => u.mark))) { const f = sim.units.find((q) => q.id === e && q.hp > 0 && vis(q)); if (f) reticle(sx(f.x, f.y), sy(f.x, f.y), 0.9); } // what your units are focusing
    if (own.some((u) => u.hp > 0 && u.mark === -1)) { const b = sim.base[1 - me]; reticle(sx(b.x, b.y), sy(b.x, b.y), 1.5); }
    for (const u of own) if (u.hp > 0 && u.go && sim.t - u.ordT < 60 && (own.length < 14 || u.id % Math.ceil(own.length / 10) === 0)) { const pts = sim.trip(u, u.gx, u.gy, u.port), c = u.flee ? '#ffffffb0' : '#ffd21f80'; path(pts, c, (u.flee ? 4 : 3) * Z(), [2, 8]); if (!u.raid) disc(sx(u.gx + 0.5, u.gy + 0.5), sy(u.gx + 0.5, u.gy + 0.5), 4 * Z(), u.flee ? '#fff' : YOU); } // where walking units are headed: white for a retreat. In a crowd, only some of them
    holdCheck(); for (const d of drags.values()) if (d.on) aim(d);
    for (const drag of drags.values()) if (drag.k === 'units' && !drag.on && !drag.held && (ctl === 'hold' || ctl === 'tap') && now - drag.t0 > 0.08) { const u = drag.u, X = sx(u.x, u.y), Y = sy(u.x, u.y), q = clamp((now - drag.t0) / HOLD, 0, 1); g.lineCap = 'round'; for (const [w, c] of [[11, INK], [6, '#fff']]) { g.beginPath(); g.arc(X, Y, C * 0.86, -1.5708, -1.5708 + q * 6.2832); g.lineWidth = w; g.strokeStyle = c; g.stroke(); } } // the hold ring filling up
    if (st.hint?.art && !drags.size) { const u = own.find((q) => q.hp > 0); if (u) { const q = (now * 0.6) % 1, e = clamp((q - 0.15) / 0.6, 0, 1), x0 = sx(u.x, u.y), y0 = sy(u.x, u.y), x1 = sx(u.x - 2.5, u.y - 3.5), y1 = sy(u.x - 2.5, u.y - 3.5); poly([[x0, y0], [x1, y1]], '#fff', 4, [3, 10]); disc(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e, 18, '#ffffffc8'); } }
  }
  for (const p of parts) { p.t += dt; const q = clamp(p.t / p.T, 0, 1), X = sx(p.x, p.y), Y = sy(p.x, p.y);
    if (p.k === 'shot') poly([[sx(p.a.x, p.a.y), sy(p.a.x, p.a.y)], [sx(p.b.x, p.b.y), sy(p.b.x, p.b.y)]], p.c, 5 * (1 - q) + 1); else if (p.k === 'ring') { g.beginPath(); g.arc(X, Y, p.r * C * (0.3 + 0.7 * q), 0, 7); g.lineWidth = 7 * (1 - q) + 0.5; g.globalAlpha = 1 - q; g.strokeStyle = p.c; g.stroke(); g.globalAlpha = 1; }
    else if (p.k === 'spark') { for (let i = 0; i < p.n; i++) { const a = p.s + (i * 6.28) / p.n + (i % 3) * 0.3, d = p.r * C * q * (0.6 + (i % 4) * 0.15); disc(X + Math.cos(a) * d, Y + Math.sin(a) * d, (1 - q) * C * 0.09 + 0.3, p.c); } } else text(p.s, X, Y - q * 18 - 8, C * 0.5 * (q < 0.15 ? 0.6 + q * 3 : 1), p.c); }
  parts = parts.filter((p) => p.t < p.T);
}
function reticle(X, Y, k) { const r = C * 0.62 * k * (1 + 0.06 * Math.sin(now * 10)); g.lineCap = 'round'; for (const w of [7, 3.5]) { g.strokeStyle = w > 5 ? INK : '#ff5a4e'; g.lineWidth = w; g.beginPath(); g.arc(X, Y, r, 0, 7); g.stroke(); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785; g.beginPath(); g.moveTo(X + Math.cos(a) * r * 0.7, Y + Math.sin(a) * r * 0.7); g.lineTo(X + Math.cos(a) * r * 1.3, Y + Math.sin(a) * r * 1.3); g.stroke(); } } }
function aim(d) { // what will happen when you let go
  const p = toMap(d.x, d.y); if (d.k === 'box') { g.fillStyle = '#ffffff22'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.fillRect(d.sx, d.sy, d.x - d.sx, d.y - d.sy); g.strokeRect(d.sx, d.sy, d.x - d.sx, d.y - d.sy); return; }
  if (d.k === 'lasso') { g.beginPath(); d.path.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.lineJoin = g.lineCap = 'round'; g.lineWidth = C * 0.9; g.strokeStyle = '#ffffff1c'; g.stroke(); g.lineWidth = 3; g.setLineDash([6, 8]); g.strokeStyle = '#fff'; g.stroke(); g.setLineDash([]); return; }
  const us = mine().filter((u) => d.set.has(u.id)), E = sim.base[1 - me]; if (!us.length) return; const fb = onBase(d.x, d.y), f = fb ? sim.base[1 - me] : foeAt(d.x, d.y);
  if (f) { const X = sx(f.x, f.y), Y = sy(f.x, f.y); for (const u of us) poly([[sx(u.x, u.y), sy(u.x, u.y)], [X, Y]], '#ff5a4e', 4, [3, 9]); reticle(X, Y, fb ? 1.7 : 1.15); return; } const hitB = hyp(E.x - p.x, E.y - p.y) < BR + 0.6; p.x = clamp(p.x, 0.1, W - 0.1); p.y = clamp(p.y, 0.1, H - 0.1); if (hitB) { p.x = E.x; p.y = E.y; }
  const flee = sim.fleeing(us, p.x, p.y), col = flee ? '#fff' : YOU, door = sim.portal(p.x, p.y), to = door ? sim.twin(door) : [p.x, p.y], every = Math.ceil(us.length / 8); sim.plan(us, to[0], to[1]).forEach(([u, gx, gy], i) => { const X = sx(gx + 0.5, gy + 0.5), Y = sy(gx + 0.5, gy + 0.5); box(X - C * 0.42, Y - C * 0.42, C * 0.84, C * 0.84, 8 * Z(), flee ? '#ffffff66' : '#ffd21f55'); if (i % every === 0) path(sim.trip(u, gx, gy, door), col, 4 * Z(), [3, 9]); });
  if (door) text('ENTER', clamp(d.x, 44, innerWidth - 44), d.y - Math.max(38, C * 1.15), Math.max(15, C * 0.4), '#fff');
  else if (flee) text('RETREAT', clamp(d.x, 56, innerWidth - 56), d.y - Math.max(38, C * 1.15), Math.max(15, C * 0.4), '#fff');
  if (hitB) { g.beginPath(); g.arc(sx(E.x, E.y), sy(E.x, E.y), C * (1.15 + 0.08 * Math.sin(now * 12)), 0, 7); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); }
  if (types) for (const e of sim.units) if (e.team !== me && e.hp > 0 && vis(e)) { const ms = us.map((u) => mult(u.type, e.type)), m = Math.max(...ms); if (m !== 1 && (m > 1 || us.length === 1)) text(m > 1 ? '×2' : '×½', sx(e.x, e.y), sy(e.x, e.y) - C * 0.7, C * 0.42, m > 1 ? '#fff' : '#aab2c8'); }
}

/* ---------- loop ---------- */
function frame(ms) {
  const dt = last ? Math.min(0.1, (ms - last) / 1000) : 0.016; last = ms; now += dt; let k = acc / DT; if (catching) { draw(1, 0); return; } if (!paused) {
    if (link && !sim.over && playing) { // a linked match: both devices step together, and wait for each other
      net.poll(link); const ok = link.advance(dt, tick); k = link.blend; const away = Math.max(net.away, link.stall > 1.5 ? link.stall : 0);
      if (net.gone) finish('gone'); else if (link.bad) finish('bad'); else if (!ok && away > 1.5) { say(`Waiting for the other player… ${Math.max(0, Math.ceil(GRACE - away))}`, 0.5); st.waited = true; } else if (st.waited) { st.waited = false; say(''); }
    } else {
      slow = Math.max(0, slow - dt); acc += dt * (slow > 0 ? 0.25 : 1);
      while (acc >= DT) { acc -= DT; if (!sim.over) { if (!link) tick(); } else { for (const u of sim.units) { u.px = u.x; u.py = u.y; } if (!playing && !$('menu').classList.contains('hide')) demo(); else sim.t += DT; events(); } }
      k = acc / DT; if (net && again && net.both()) { const n = new Net(net.room, { gid: net.gid, n: net.n + 1, me: net.me, m: net.m, score: net.score, rejoin: net.rejoin, shared: net.shared }); start(n.m, n.seed, 1, n); }
    }
    if (playing) { for (const id of sel) if (!sim.units.some((u) => u.id === id && u.hp > 0)) sel.delete(id); sayT -= dt; if (sayT <= 0) say(''); hud(); if (!sim.over) coach(dt); }
  }
  audio.tick({ paused: paused || document.hidden, heat: sim.units.reduce((n, u) => n + (vis(u) && sim.t - u.hurtT < 1 ? 1 : 0), 0), danger: sim.hearts(me) < sim.hearts(1 - me), w: W, h: H, land }); draw(clamp(k, 0, 1), paused ? 0 : dt);
}
function tick() { for (const u of sim.units) { u.px = u.x; u.py = u.y; } for (const b of bots) b.step(DT); sim.step(DT); for (const u of sim.units) if (u.px === undefined) { u.px = u.x; u.py = u.y; } events(); }
menu(); const loop = (t) => { requestAnimationFrame(loop); if (!window.__manual) frame(t); }; requestAnimationFrame(loop);
// A page in the background gets no frames, so a linked match would stop there, and the other player would be left waiting.
// Keep it moving without drawing: on a timer, and whenever the other side's orders arrive (those still come in the background).
let bgLast = 0;
function behind() {
  if (!document.hidden || !link || !playing || paused || catching || sim.over) { bgLast = 0; return; }
  const t = performance.now(), dt = bgLast ? Math.min(1, (t - bgLast) / 1000) : 0; bgLast = t; if (!dt) return;
  net.poll(link); link.advance(dt, tick); parts = [];
}
heard.f = behind; setInterval(behind, 100); document.addEventListener('visibilitychange', () => { bgLast = 0; last = 0; });
window.__t = { get sim() { return sim; }, get net() { return net; }, get link() { return link; }, get me() { return me; }, lob, get st() { return st; }, get sel() { return sel; }, get drag() { return [...drags.values()][0] || null; }, drags, get ctl() { return ctl; }, set ctl(v) { ctl = v; ctlLabel(); }, frame, start, menu, scr: (x, y) => [sx(x, y), sy(x, y)], auto(k) { bots = bots.filter((b) => b.team); if (k >= 0) bots.push(new Bot(sim, 0, k)); }, audio };
