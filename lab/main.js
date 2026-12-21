// The lab: a list of prototypes, and the shell each one runs in (menu, score, buttons, friend matches, end screen, frame loop).
import { Stage, store, audio } from './stage.js';
import { Link } from './link.js';
import feint from './feint.js'; import jinx from './jinx.js'; import floodgate from './floodgate.js'; import warband from './warband.js'; import linebreak from './linebreak.js';
const GAMES = [feint, jinx, floodgate, warband, linebreak], DT = 1 / 30, app = document.getElementById('app'), esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const G = GAMES.find((x) => x.id === new URLSearchParams(location.search).get('g')), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const keepPrev = (sim) => { for (const o of sim.movers()) { o.px = o.x; o.py = o.y; } };
const fresh = (sim) => { for (const o of sim.movers()) if (o.px === undefined) { o.px = o.x; o.py = o.y; } };
function advance(sim, bots, dt) { keepPrev(sim); for (const b of bots) b.step(dt); sim.step(dt); fresh(sim); sim.last = sim.ev; sim.ev = []; return sim.last; }

if (G) play(G); else hub();

/* ---------- the list ---------- */
function hub() {
  document.title = 'Blindside Lab'; app.id = 'hub';
  app.innerHTML = `<header><a class="back" href="../">‹ Play the original Blindside</a><h1>Blindside Lab</h1><p>Five small strategy games. Each one starts from something your thumb does well, instead of shrinking a mouse-and-keyboard game onto a phone. Play them against the computer or a friend.</p></header><div class="cards">${GAMES.map((q) => { const r = store.get('rec-' + q.id, [0, 0]); return `<a class="proto" style="--bg:${q.ground}" href="?g=${q.id}"><canvas aria-hidden="true"></canvas><div><h2>${q.name}</h2><b>${q.verb}</b><p>${q.pitch}</p><span class="rec">${r[0] + r[1] ? `You ${r[0]} – ${r[1]} computer` : q.mins}</span></div></a>`; }).join('')}</div>`;
  const demos = GAMES.map((q, i) => { const cv = app.querySelectorAll('canvas')[i], s = new Stage(cv, q, true), d = { q, cv, s, on: true, acc: 0, start() { d.sim = s.sim = new q.Sim((Math.random() * 1e9) | 0, q.demo); d.bots = [new q.Bot(d.sim, 0, q.demoSkill ?? 1, Math.random() * 1e9), new q.Bot(d.sim, 1, q.demoSkill ?? 1, Math.random() * 1e9)]; d.view = new q.View(s); fresh(d.sim); } }; d.start(); return d; });
  const size = () => { for (const d of demos) { const b = d.cv.getBoundingClientRect(); d.s.size(b.width, b.height, undefined, 2.7); } }; size(); addEventListener('resize', size);
  const io = new IntersectionObserver((l) => { for (const e of l) demos.find((d) => d.cv === e.target).on = e.isIntersecting; }); for (const d of demos) io.observe(d.cv);
  for (const d of demos) for (let i = 0; i < 300; i++) { advance(d.sim, d.bots, DT); if (d.sim.over) d.start(); } // start a few seconds in, so there is something to see
  let last = 0; const loop = (ms) => { requestAnimationFrame(loop); const dt = last ? Math.min(0.05, (ms - last) / 1000) : 0; last = ms; for (const d of demos) if (d.on) { if (still && d.drawn) continue; d.drawn = true; d.s.now += dt; d.acc += dt; while (d.acc > DT) { d.acc -= DT; if (d.sim.over) { d.start(); } d.view.events(advance(d.sim, d.bots, DT)); } d.s.k = d.acc / DT; d.view.draw(dt); } }; requestAnimationFrame(loop);
}

/* ---------- one prototype ---------- */
function play(G) {
  document.title = `${G.name} · Blindside Lab`; document.body.classList.add('play'); window.__sid = '-lab-' + G.id; const $ = (id) => document.getElementById(id);
  app.innerHTML = `<canvas id="board" aria-label="${G.name} board"></canvas><div id="hud" class="hide"><div id="top"><div class="s" id="sa"></div><div id="sm"></div><div class="s" id="sb"></div><button id="pause" aria-label="Pause"><svg viewBox="0 0 24 24"><path d="M5 3h5v18H5zM14 3h5v18h-5z"/></svg></button></div><div id="call"></div><div id="say" class="hide" role="status"></div><div id="bar"></div></div><div id="turn">Turn your phone upright to play</div><div id="menu" class="sheet"></div><div id="dlg" class="sheet hide"></div>`;
  const cv = $('board'), S = new Stage(cv, G); let sim, view, bots = [], on = false, paused = false, open = false, acc = 0, last = 0, diff = store.get('diff', 1), friend = false, net = null, link = null, again = false, hint = null, sayT = 0, barHTML = '', bg = 0, NET = null, wiring = false;
  const done = new Set(store.get('hints-' + G.id, []));
  const size = () => { const st = parseFloat(getComputedStyle($('top')).top) || 6, sb = parseFloat(getComputedStyle($('bar')).bottom) || 8; S.size(innerWidth, innerHeight, { t: st + 48, b: sb + (G.bar || 70) }); $('say').style.top = `${st + 52}px`; }; addEventListener('resize', size);
  const say = (t, sec = 3) => { const e = $('say'); if (e.textContent !== t) e.textContent = t; e.classList.toggle('hide', !t); sayT = t ? sec : 0; }; const call = (t) => { const c = $('call'); c.textContent = t; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); };
  S.say = say; S.call = call; S.act = (c) => (link ? link.order(c) : sim.cmd(S.me, c)); S.mark = (k) => { if (!done.has(k)) { done.add(k); store.set('hints-' + G.id, [...done]); if (hint?.id === k) { hint = null; say(''); } } };

  function begin(n = null) {
    net = n; S.me = n ? n.me : 0; const seed = n ? n.seed : (Math.random() * 1e9) | 0; sim = S.sim = new G.Sim(seed, n ? G.friend : G.solo); bots = n ? [] : [new G.Bot(sim, 1, diff, (Math.random() * 1e9) | 0)]; link = n ? new Link(sim, S.me, (m) => n.send(m)) : null; if (n) n.open();
    S.parts = []; S.demo = false; view = S.view = new G.View(S); fresh(sim); on = true; again = paused = open = false; acc = last = 0; hint = null; barHTML = ''; $('menu').classList.add('hide'); $('dlg').classList.add('hide'); $('hud').classList.remove('hide'); size(); hud(); say(''); call(G.start || 'Go!'); audio.scene('match'); audio.play('fight');
  }
  function demo() { sim = S.sim = new G.Sim((Math.random() * 1e9) | 0, G.demo); bots = [new G.Bot(sim, 0, G.demoSkill ?? 1, 1), new G.Bot(sim, 1, G.demoSkill ?? 1, 2)]; S.demo = true; S.me = 0; S.parts = []; view = S.view = new G.View(S); fresh(sim); }
  function menu() {
    if (net) net.bye(); net = link = null; on = false; paused = false; NET?.busy(false); demo(); $('hud').classList.add('hide'); $('dlg').classList.add('hide'); const m = $('menu'); m.classList.remove('hide'); audio.scene('menu');
    m.innerHTML = `<div class="card" style="--bg:${G.ground}"><h1>${G.name}</h1><p class="line">${G.verb}</p><ul class="how">${G.how.map(([ic, t]) => `<li><i><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg></i><span>${t}</span></li>`).join('')}</ul><div class="seg" role="group" aria-label="Opponent">${['Easy', 'Normal', 'Hard', 'Friend'].map((t, i) => `<button data-d="${i}">${t}</button>`).join('')}</div><div id="fr" class="hide" style="display:grid;gap:10px"><p id="fmsg" role="status"></p><div id="link" class="hide"><input id="furl" readonly aria-label="Link for your friend"><button id="fcopy" class="alt">Copy link</button></div></div><button class="go" id="go">Play</button><a class="alt" href="./">All prototypes</a></div>`;
    pick(); $('go').onclick = () => { audio.init(); audio.play('click'); if (friend) NET?.invite(); else begin(); }; m.querySelector('.seg').onclick = (e) => { const d = e.target.dataset.d; if (d === undefined) return; audio.init(); audio.play('click'); friend = d === '3'; if (!friend) { diff = +d; store.set('diff', diff); } pick(); };
    $('fcopy').onclick = async () => { const u = $('furl').value; if (!u) return; const touch = matchMedia('(pointer: coarse)').matches && navigator.share; try { if (touch) await navigator.share({ title: G.name, text: `Play ${G.name} with me`, url: u }); else { await navigator.clipboard.writeText(u); $('fcopy').textContent = 'Copied!'; setTimeout(() => { if ($('fcopy')) $('fcopy').textContent = 'Copy link'; }, 1500); } } catch (e) { if (e?.name !== 'AbortError') $('furl').select(); } };
  }
  function pick() { for (const b of $('menu').querySelectorAll('[data-d]')) b.setAttribute('aria-pressed', friend ? b.dataset.d === '3' : +b.dataset.d === diff); $('fr').classList.toggle('hide', !friend); $('go').disabled = friend; if (friend) wire(); NET?.draw(); }
  async function wire() { if (!NET && !wiring) { wiring = true; NET = (await import('./friend.js')).friends({ id: G.id, begin, show: ({ msg, url, ready, wait }) => { if (on || !$('fmsg') || !friend) return; if ($('fmsg').textContent !== msg) $('fmsg').textContent = msg; $('link').classList.toggle('hide', !url); if (url && $('furl').value !== url) $('furl').value = url; $('go').disabled = !ready; $('go').textContent = wait ? 'Starting…' : 'Play'; } }); } }

  /* ---- score, buttons, hints ---- */
  const put = (id, h) => { const e = $(id); if (e.dataset.h !== h) { e.dataset.h = h; e.innerHTML = h; } };
  function hud() { const [a, m, b] = view.top(); put('sa', a); put('sm', m); put('sb', b); const h = view.bar ? view.bar() : ''; if (h !== barHTML) { barHTML = h; $('bar').innerHTML = h; } }
  function coach(dt) { if (hint) { hint.t += dt; if (hint.t > (hint.sec || 11)) S.mark(hint.id); else say(hint.say, 0.4); return; } if (sayT > 0) return; const h = (G.hints || []).find((q) => !done.has(q.id) && q.when(view, sim, S)); if (h) hint = { ...h, t: 0 }; }
  $('bar').addEventListener('pointerdown', (e) => { const b = e.target.closest('button'); if (!b || b.disabled || !on || paused || sim.over) return; e.preventDefault(); audio.init(); view.press(b.dataset.b); hud(); });
  $('bar').addEventListener('click', (e) => { if (e.detail === 0) { const b = e.target.closest('button'); if (b && !b.disabled && on && !paused && !sim.over) { view.press(b.dataset.b); hud(); } } }); // from a keyboard
  const pt = (e) => ({ id: e.pointerId, ...S.map(e.clientX, e.clientY), px: e.clientX, py: e.clientY, touch: e.pointerType !== 'mouse' });
  cv.addEventListener('pointerdown', (e) => { audio.init(); if (!on || paused || sim.over) return; try { cv.setPointerCapture(e.pointerId); } catch { /* gone */ } view.down?.(pt(e)); });
  cv.addEventListener('pointermove', (e) => { if (on && !paused && !sim.over) view.move?.(pt(e)); }); cv.addEventListener('pointerup', (e) => { if (on && !paused && !sim.over) view.up?.(pt(e)); }); cv.addEventListener('pointercancel', (e) => view.up?.(pt(e), true)); cv.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => { if (!on || e.metaKey || e.ctrlKey) return; if (e.key === 'Escape') return pause(); if (!paused && !sim.over) view.key?.(e.key.toLowerCase(), true, e); }); addEventListener('keyup', (e) => { if (on) view.key?.(e.key.toLowerCase(), false, e); });
  function pause() {
    if (!on || sim.over) return; open = !open; if (!link) { paused = open; last = 0; } $('dlg').classList.toggle('hide', !open); if (!open) return;
    $('dlg').innerHTML = `<div class="card" style="--bg:${G.ground}"><h2>${link ? 'Menu' : 'Paused'}</h2>${link ? '<p>The match keeps going while this is open.</p>' : ''}<ul class="how">${G.how.map(([ic, t]) => `<li><i><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg></i><span>${t}</span></li>`).join('')}</ul><button class="go" data-a="r">Back to the game</button><div class="pair"><button class="alt" data-a="s">Sound: ${audio.sfxOn ? 'on' : 'off'}</button><button class="alt" data-a="m">Music: ${audio.musicOn ? 'on' : 'off'}</button></div><div class="pair">${link ? '' : '<button class="alt" data-a="n">Restart</button>'}<button class="alt" data-a="q">Leave</button></div></div>`;
  }
  $('pause').onclick = pause; document.addEventListener('visibilitychange', () => { if (document.hidden && on && !paused && !link && !window.__keep) pause(); });
  $('dlg').onclick = (e) => { const a = e.target.dataset.a; if (!a) return; audio.init(); audio.play('click'); if (a === 'r') pause(); else if (a === 'n') begin(); else if (a === 'g') { again = true; net.again(); e.target.textContent = 'Waiting for them…'; e.target.disabled = true; } else if (a === 'q') menu(); else if (a === 's') { audio.setSfx(!audio.sfxOn); store.set('sfx', audio.sfxOn); e.target.textContent = 'Sound: ' + (audio.sfxOn ? 'on' : 'off'); } else if (a === 'm') { audio.setMusic(!audio.musicOn); store.set('music', audio.musicOn); e.target.textContent = 'Music: ' + (audio.musicOn ? 'on' : 'off'); } };
  function finish(why) {
    if (!on) return; on = false; open = false; const w = why ? (why === 'gone' ? 1 : -1) : sim.over.w < 0 ? -1 : sim.over.w === S.me ? 1 : 0; if (net) { if (!why && w >= 0) net.score[w ? 0 : 1]++; net.close(); } else if (w >= 0) { const r = store.get('rec-' + G.id, [0, 0]); r[w ? 0 : 1]++; store.set('rec-' + G.id, r); }
    const head = why === 'gone' ? 'They left' : why === 'bad' ? 'Match stopped' : w < 0 ? 'Draw' : w ? 'You win' : 'You lose', note = why === 'bad' ? 'The two devices stopped agreeing about the match, so it was stopped.' : why === 'gone' ? 'The other player left or lost their connection.' : view.verdict(w);
    $('dlg').innerHTML = `<div class="card"><h2 class="res ${w < 0 ? 'draw' : w ? '' : 'lost'}">${head}</h2><p>${esc(note)}</p>${net && !why ? `<p>Series: you ${net.score[0]} – ${net.score[1]} them</p>` : ''}${net ? (why ? '' : '<button class="go" data-a="g">Rematch</button>') : '<button class="go" data-a="n">Play again</button>'}<button class="alt" data-a="q">Menu</button></div>`; $('dlg').classList.remove('hide'); audio.scene('menu'); audio.play(w > 0 ? 'win' : 'lose'); say('');
  }
  function tick() { const ev = advance(sim, bots, DT); view.events(ev); if (on && ev.some((e) => e.k === 'over')) { S.shake = 18; setTimeout(() => finish(), 1700); } }
  function frame(ms) {
    const dt = last ? Math.min(0.1, (ms - last) / 1000) : 0.016; last = ms;
    if (!paused) {
      S.now += dt;
      if (link && on && !sim.over) {
        net.poll(link); const ok = link.advance(dt, tick); S.k = link.blend; const away = Math.max(net.away, link.stall > 1.5 ? link.stall : 0);
        if (net.gone) finish('gone'); else if (link.bad) finish('bad'); else if (!ok && away > 1.5) say(`Waiting for the other player… ${Math.max(0, Math.ceil(60 - away))}`, 0.5);
      } else { acc += dt; while (acc >= DT) { acc -= DT; if (!sim.over) { if (!link) tick(); } else { if (!on && !$('menu').classList.contains('hide')) demo(); keepPrev(sim); } } S.k = acc / DT; if (net && again && net.both()) begin(NET.rematch(net)); }
      if (on) { sayT -= dt; if (sayT <= 0) say(''); hud(); if (!sim.over) coach(dt); }
    }
    audio.tick({ paused: paused || document.hidden, heat: on ? view.heat?.() ?? 1 : 0, danger: false, w: G.W, h: G.H, land: false }); view.draw(paused ? 0 : dt);
  }
  // keep a friend match moving while this tab is in the background
  const behind = () => { if (!document.hidden || !link || !on || sim.over) { bg = 0; return; } const t = performance.now(), dt = bg ? Math.min(1, (t - bg) / 1000) : 0; bg = t; if (dt) { net.poll(link); link.advance(dt, tick); S.parts = []; } }; setInterval(behind, 100); S.behind = behind; import('../net.js').then((m) => { m.heard.f = behind; });
  menu(); if (/^#vs-/.test(location.hash)) { friend = true; pick(); } size(); const loop = (t) => { requestAnimationFrame(loop); if (!window.__manual) frame(t); }; requestAnimationFrame(loop);
  window.__t = { get sim() { return sim; }, get view() { return view; }, get link() { return link; }, get net() { return net; }, S, begin, menu, frame, scr: (x, y) => [S.sx(x), S.sy(y)] };
}
