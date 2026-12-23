(function () {
  'use strict';
  const E = window.Engine, { A, W, H, at } = E, STEP = 1000 / E.TICK;
  const $ = q => document.querySelector(q);
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touchy = matchMedia('(pointer:coarse)').matches;
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const button = (text, cls, fn) => { const b = el('button', text, cls); b.type = 'button'; b.onclick = fn; return b; };
  const big = (id, weapon) => { const c = Scene.make(192, 192), q = c.getContext('2d'); if (E.WEAPONS[id]) { q.translate(96, 96); q.rotate(id === 'adagas' ? 0 : .7); q.scale(1.35, 1.35); q.translate(-96, id === 'adagas' ? -106 : -92); } q.drawImage(Art.sprite(id, 192, weapon), 0, 0); c.setAttribute('aria-hidden', 'true'); return c; };
  const fmt = n => Number(n).toLocaleString('pt-BR'), clock = t => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem(k); } catch (e) { /* sem armazenamento */ } } };

  let s = null, hero = '', ranking = null;

  /* ---------- run guardada: semente e comandos bastam para refazer tudo ---------- */
  const SAVE = 'fimbulvetr-run';
  let savedAt = 0;
  function save() {
    if (!s || s.over) return;
    savedAt = performance.now();
    store.set(SAVE, JSON.stringify({ v: E.VERSION, name: hero, cls: s.cls, seed: s.seed, log: E.encode(s.log), floor: s.floor, lvl: s.hero.lvl, turn: s.turn }));
  }
  function saved() {
    try { const d = JSON.parse(store.get(SAVE)); return d && d.v === E.VERSION && Object.prototype.hasOwnProperty.call(E.CLASSES, d.cls) && E.REALMS[d.floor - 1] ? d : null; } catch (e) { return null; }
  }
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden && s && !s.over) { save(); if (!panel && !s.pending) openPause(); } });

  /* ---------- abertura ---------- */
  Object.entries(E.CLASSES).forEach(([id, c], i) => {
    const l = el('label', null, 'cls'), r = document.createElement('input');
    r.type = 'radio'; r.name = 'cls'; r.value = id; r.checked = i === 0;
    l.append(r, big(id, c.weapon), el('strong', c.name), el('small', c.tip)); $('#classes').append(l);
  });
  function classInfo() {
    const c = E.CLASSES[new FormData($('#start')).get('cls')], box = $('#clsinfo');
    box.replaceChildren(...[[E.WEAPONS[c.weapon].name, E.WEAPONS[c.weapon].desc], [c.skill[0], c.desc[0]], [c.skill[1] + ' (talento)', c.desc[1]]].map(([a, b]) => { const p = el('p'); p.append(el('b', a + '. '), b + '.'); return p; }));
  }
  $('#classes').addEventListener('change', classInfo); classInfo();

  function drawSaved() {
    const d = saved(), b = $('#saved'); b.hidden = !d; armed = false; $('#startbtn').textContent = d ? 'Começar outra' : 'Começar run'; $('#startbtn').className = d ? 'second' : 'main';
    if (!d) return;
    const info = el('div'); info.append(el('strong', d.name), el('span', E.CLASSES[d.cls].name + ' nível ' + d.lvl + ', em ' + E.REALMS[d.floor - 1].name + ', ' + clock(d.turn) + ' de jogo'));
    b.replaceChildren(big(d.cls, E.CLASSES[d.cls].weapon), info, button('Continuar run', 'main', resume));
  }
  function resume() {
    const d = saved(); if (!d) return drawSaved();
    let t; try { t = E.restore(d.seed, d.cls, d.log); } catch (e) { t = null; }
    if (!t || t.over) { store.del(SAVE); drawSaved(); $('#startmsg').textContent = 'A run guardada não pôde ser aberta e foi descartada.'; return; }
    hero = d.name; s = t; enter(); banner = 0; if (!s.pending) openPause('Run retomada');
  }

  function drawRank() {
    const list = ranking || [];
    $('#rank').replaceChildren(...Array.from({ length: 5 }, (_, i) => {
      const r = list[i], li = el('li'), info = el('div');
      li.append(el('span', i + 1, 'pos'));
      if (!r) { li.append(el('span'), el('span', 'Vaga livre', 'empty'), el('span')); return li; }
      const known = Object.prototype.hasOwnProperty.call(E.CLASSES, r.cls) ? r.cls : 'b', realm = E.REALMS[r.floor - 1];
      info.append(el('strong', r.name), el('small', '@' + r.user + ', ' + E.CLASSES[known].name + '. ' + (r.won ? 'Venceu Fenrir' : 'Caiu em ' + (realm ? realm.name : '?') + ' (' + r.cause + ')') + ' em ' + clock(Number(r.turns) || 0)));
      li.append(big(known, E.CLASSES[known].weapon), info, el('span', fmt(r.score), 'pts'));
      return li;
    }));
  }
  async function loadRank() {
    const msg = $('#rankmsg'); drawRank();
    if (!Ranking.repo()) { msg.textContent = 'O ranking aparece aqui quando o jogo estiver publicado no GitHub Pages.'; return; }
    msg.textContent = 'Carregando o ranking...';
    try { ranking = await Ranking.load(); msg.textContent = ''; } catch (e) { msg.textContent = 'Não foi possível ler o ranking no GitHub agora. Recarregue a página para tentar de novo.'; }
    drawRank();
  }

  let armed = false;
  $('#name').value = store.get('fimbulvetr-nome') || '';
  $('#start').addEventListener('submit', ev => {
    ev.preventDefault();
    const n = $('#name').value.trim(); if (!n) return;
    if (saved() && !armed) { armed = true; $('#startbtn').textContent = 'Apagar a guardada e começar'; $('#startmsg').textContent = 'Só cabe uma run guardada. Toque de novo para trocar pela nova.'; return; }
    hero = n; store.set('fimbulvetr-nome', n); begin(new FormData(ev.target).get('cls'));
  });

  function begin(cls) { s = E.newGame(crypto.getRandomValues(new Uint32Array(1))[0], cls); enter(); save(); }
  function enter() {
    $('#title').hidden = true; $('#game').hidden = false; closePanel(); $('#startmsg').textContent = '';
    fx = []; flash.clear(); last.clear(); FX.clear(); cam = null; banner = 2200; walk = null; acc = 0; release(); hudKey = '';
    document.activeElement.blur(); landscape(); resize(); hud();
    if (s.pending) choice();
  }
  /* no celular o jogo pede tela cheia e deitada; onde o navegador não deixa, aparece o aviso para virar */
  let upright = false;
  async function landscape() {
    if (!touchy) return;
    try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch (e) { /* o aviso #turn cobre este caso */ }
  }
  $('#upright').onclick = () => { upright = true; $('#game').classList.add('upright'); };
  const turned = () => touchy && !upright && innerHeight > innerWidth;
  function home() { s = null; closePanel(); $('#game').hidden = true; $('#title').hidden = false; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); scrollTo(0, 0); drawSaved(); loadRank(); }

  /* ---------- controles ---------- */
  const MOVES = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  const KEYS = { KeyJ: 'atk', KeyF: 'atk', KeyE: A.SKILL, KeyK: A.SKILL, KeyR: A.SKILL2, KeyL: A.SKILL2, Space: A.DASH, ShiftLeft: A.DASH, KeyQ: A.POTION, KeyI: 'bag', KeyB: 'bag', KeyT: 'tal', Escape: 'pause', KeyP: 'pause', Digit1: 1, Digit2: 2, Digit3: 3, Numpad1: 1, Numpad2: 2, Numpad3: 3 };
  const held = new Set();
  let stick = null, atk = false, pointer = null, walk = null, acc = 0, panel = '', dirNow = 0, dirAge = 9, queue = [];
  function release() { held.clear(); stick = null; atk = false; pointer = null; $('#base').hidden = true; document.querySelectorAll('#pad .on').forEach(b => b.classList.remove('on')); }
  addEventListener('blur', release);

  function command(k) {
    if (!s || s.over) return;
    if (k === 'bag') return panel === 'bag' ? closePanel() : openBag();
    if (k === 'tal') return panel === 'tal' ? closePanel() : openTalents();
    if (k === 'pause') return panel ? closePanel() : openPause();
    if (panel || s.pending) return;
    queue.push(k);
  }
  addEventListener('keydown', e => {
    if (!s || s.over || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = KEYS[e.code];
    if (MOVES[e.code]) { e.preventDefault(); if (!panel && !s.pending) { held.add(e.code); walk = null; } return; }
    if (k === undefined || ((e.code === 'Space') && (panel || s.pending))) return;
    e.preventDefault(); if (e.repeat) return;
    if (k === 'atk') { held.add('atk'); return; }
    if (typeof k === 'number' && k < 4) { if (s.pending) pickOne(k - 1); return; }
    command(k);
  });
  addEventListener('keyup', e => { held.delete(e.code); if (KEYS[e.code] === 'atk') held.delete('atk'); });

  $('#pad').addEventListener('pointerdown', e => {
    const b = e.target.closest('button'); if (!b || e.button) return;
    e.preventDefault(); b.classList.add('on');
    if (b.dataset.a === 'atk') { atk = e.pointerId; walk = null; } else command(+b.dataset.a);
  });
  $('#pad').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !e.detail && b.dataset.a !== 'atk') command(+b.dataset.a); });
  $('#menu').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { command(b.dataset.a); b.blur(); } });
  $('#game').addEventListener('contextmenu', e => e.preventDefault());

  /* direcional analógico: nasce onde o polegar encostar na metade esquerda */
  const cv = $('#cv'), g = cv.getContext('2d');
  function stickOn(e) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY, vx: 0, vy: 0 }; walk = null; const b = $('#base'), r = $('#game').getBoundingClientRect(); b.hidden = false; b.style.left = e.clientX - r.left + 'px'; b.style.top = e.clientY - r.top + 'px'; $('#knob').style.transform = ''; }
  $('#zone').addEventListener('pointerdown', e => { e.preventDefault(); if (s && !panel && !s.pending) stickOn(e); });
  cv.addEventListener('pointerdown', e => {
    if (!s || !cam || panel || s.pending || s.over) return;
    if (e.pointerType !== 'mouse' && e.clientX < innerWidth * .46 && !stick) return stickOn(e);
    if (e.button === 2) return command(A.SKILL);
    if (e.button) return;
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY }; aimWalk();
  });
  addEventListener('pointermove', e => {
    if (stick && e.pointerId === stick.id) {
      let x = e.clientX - stick.x, y = e.clientY - stick.y; const d = Math.hypot(x, y), R0 = 46;
      if (d > R0 * 1.5) { stick.x += x * (1 - R0 * 1.5 / d); stick.y += y * (1 - R0 * 1.5 / d); const r = $('#game').getBoundingClientRect(); $('#base').style.left = stick.x - r.left + 'px'; $('#base').style.top = stick.y - r.top + 'px'; x = e.clientX - stick.x; y = e.clientY - stick.y; }
      stick.vx = d > 9 ? x : 0; stick.vy = d > 9 ? y : 0; const k = Math.min(1, R0 / (d || 1)); $('#knob').style.transform = `translate(${x * k}px,${y * k}px)`;
    } else if (pointer && e.pointerId === pointer.id) { pointer.x = e.clientX; pointer.y = e.clientY; }
  });
  const lift = e => {
    if (stick && e.pointerId === stick.id) { stick = null; $('#base').hidden = true; }
    if (pointer && e.pointerId === pointer.id) pointer = null;
    if (atk === e.pointerId) atk = false;
    if (!e.target.closest || e.target.closest('#pad') || !atk) document.querySelectorAll('#pad .on').forEach(b => { if (b.dataset.a !== 'atk' || atk === false) b.classList.remove('on'); });
  };
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);

  function ground(p) { const r = cv.getBoundingClientRect(), X = ((p.x - r.left) * scale + cam.x) / R, Y = ((p.y - r.top) * scale + cam.y) / R * 2; return { x: (X + Y) / 2, y: (Y - X) / 2 }; }
  function mobUnder(p) {
    const r = cv.getBoundingClientRect(), X = (p.x - r.left) * scale + cam.x, Y = (p.y - r.top) * scale + cam.y;
    return s.mobs.filter(m => E.sees(s, m)).sort((a, b) => b.x + b.y - a.x - a.y).find(m => { const k = E.MOBS[m.kind].boss ? 1.75 : 1, dx = X - (m.x - m.y) * R, dy = Y - (m.x + m.y) * R / 2; return Math.abs(dx) < R * .75 * k && dy < R * .45 && dy > -R * 2.1 * k; });
  }
  function aimWalk() { const m = mobUnder(pointer), q = m || ground(pointer); walk = { mob: m ? m.id : 0, x: q.x, y: q.y, stuck: 0 }; }

  /* vetor da tela para uma das 16 direções do mapa */
  function toDir(vx, vy) { const a = Math.atan2(vy - vx / 2, vx / 2 + vy); return ((Math.round(a / (Math.PI / 8)) % 16) + 16) % 16 + 1; }
  function mapDir(dx, dy) { return ((Math.round(Math.atan2(dy, dx) / (Math.PI / 8)) % 16) + 16) % 16 + 1; }
  /* direção para chegar a um ponto, contornando paredes e lava */
  function steer(q) {
    const h = s.hero;
    if (E.fire(s, h, q)) return mapDir(q.x - h.x, q.y - h.y);
    const goal = at(E.cell(q.x), E.cell(q.y)), cx = E.cell(h.x), cy = E.cell(h.y), me = at(cx, cy);
    if (q.x < 0 || q.y < 0 || q.x > W - 1 || q.y > H - 1 || s.map[goal] === E.WALL || !s.seen[goal]) return -1;
    const map = s.map.map((c, i) => i !== goal && i !== me && (!s.seen[i] || c === E.LAVA) ? E.WALL : c), d = E.distances(map, goal);
    let v = d[me], best = -1; if (v < 0) return -1;
    for (let k = 0; k < 8; k++) { const i = at(cx + E.DX[k], cy + E.DY[k]); if (d[i] >= 0 && d[i] < v && E.canGo(s, cx, cy, k)) { v = d[i]; best = k; } }
    return best < 0 ? -1 : mapDir(cx + E.DX[best] - h.x, cy + E.DY[best] - h.y);
  }
  const reachOf = m => { const w = E.WEAPONS[s.hero.weapon]; return w.shot ? 6.4 : w.range + m.r - .15; };
  function wish() { /* o que o jogador quer neste passo: [direção, atacando] */
    const h = s.hero; let vx = 0, vy = 0, fight = atk !== false || held.has('atk');
    if (stick) { vx = stick.vx; vy = stick.vy; } else { for (const k of held) if (MOVES[k]) { vx += MOVES[k][0]; vy += MOVES[k][1]; } if (vx && vy) vy *= .5; }
    if (vx || vy) return [toDir(vx, vy), fight];
    if (pointer && walk && !walk.mob) { const q = ground(pointer); walk.x = q.x; walk.y = q.y; }
    if (walk) {
      const m = walk.mob && s.mobs.find(o => o.id === walk.mob);
      if (walk.mob && (!m || !E.sees(s, m))) walk = null;
      else if (m) { if (E.dist(m, h) <= reachOf(m) && E.fire(s, h, m)) return [0, true]; const d = steer(m); if (d < 0) walk = null; else return [d, fight]; }
      else if (Math.hypot(walk.x - h.x, walk.y - h.y) < .14) { if (!pointer) walk = null; }
      else {
        let d = steer(walk); if (d < 0 && pointer) d = mapDir(walk.x - h.x, walk.y - h.y); /* dedo no escuro: segue a direção */
        if (d < 0 || (walk.stuck > 20 && !pointer)) walk = null; else return [d, fight];
      }
    }
    if (fight) { /* segurando o ataque longe do alvo: aproxima sozinho */
      const t = E.near(s, 5)[0]; if (t && !E.WEAPONS[h.weapon].shot && E.dist(t, h) > reachOf(t)) { const d = steer(t); if (d > 0) return [d, false]; }
      if (t && E.WEAPONS[h.weapon].shot && !E.fire(s, h, t)) { const d = steer(t); if (d > 0) return [d, false]; }
    }
    return [0, fight];
  }

  /* ---------- simulação ---------- */
  const last = new Map(); /* posição no passo anterior, para desenhar entre dois passos */
  const remember = () => { last.clear(); last.set(0, [s.hero.x, s.hero.y]); for (const l of [s.mobs, s.shots, s.allies]) for (const o of l) last.set(o.id, [o.x, o.y]); };
  function finish() { const run = s; store.del(SAVE); hud(); release(); setTimeout(() => s === run && ending(), calm ? 0 : s.won ? 1900 : 1100); return false; }
  function advance() {
    const h = s.hero, floor = s.floor; remember();
    for (const k of queue.splice(0)) { if (E.step(s, k)) effects(); else if (k === A.SKILL2 && !E.tal(s, 'segunda')) toast('Aprenda ' + E.CLASSES[s.cls].skill[1] + ' na árvore de talentos'); }
    if (s.over) return finish(); /* o golpe final pode vir de uma habilidade */
    let [d, f] = wish(); dirAge++;
    /* mudanças pequenas de direção esperam um pouco: o registro da run fica menor */
    const turn = Math.abs(d - dirNow), small = d && dirNow && Math.min(turn, 16 - turn) <= 1;
    if (d !== dirNow && small && dirAge < 5) d = dirNow; if (d !== dirNow) { dirNow = d; dirAge = 0; }
    const x = h.x, y = h.y;
    if (!E.step(s, d + (f ? 17 : 0))) return false;
    if (walk && Math.hypot(h.x - x, h.y - y) < .01) walk.stuck++;
    effects();
    if (s.floor !== floor) { fx = []; FX.clear(); last.clear(); cam = null; banner = 2200; walk = null; save(); }
    if (s.over) return finish();
    if (s.pending) { release(); walk = null; save(); hud(); choice(); return false; }
    return true;
  }

  /* ---------- painel ---------- */
  const RAR = ['#d8d0c0', '#7f9dff', '#ffd84a', '#ff8a2a'], colorOf = o => o.set ? '#5fdc7a' : RAR[o.rar];
  function bar(q, v, max, text, low) { const b = $('.' + q); b.firstElementChild.style.width = Math.max(0, Math.min(100, v / max * 100)) + '%'; b.lastElementChild.textContent = text; b.classList.toggle('low', !!low); }
  const ICON = { b: ['tiwaz', 'uruz'], s: ['algiz', 'thurisaz'], v: ['sowilo', 'hagalaz'], c: ['tiwaz', 'hagalaz'], a: ['kenaz', 'dagaz'], f: ['thurisaz', 'kenaz'], n: ['mannaz', 'isa'] };
  let hudKey = '', toastAt = 0;
  function toast(t) { const o = $('#toast'); o.textContent = t; o.hidden = false; toastAt = performance.now() + 2200; }
  function hud() {
    const h = s.hero, left = Math.ceil((E.coldLimit(s) - s.ft) / E.TICK), c = E.CLASSES[s.cls], sec = n => Math.ceil(n / E.TICK), two = E.tal(s, 'segunda');
    const key = [h.hp, h.max, h.xp, h.lvl, left, s.silver, s.points, s.msgs.length, s.msgs[s.msgs.length - 1], sec(h.cd[0]), sec(h.cd[1]), sec(h.dash), h.pot, h.pts, h.bag.length, two, s.floor, s.locked, innerWidth].join();
    const b = s.mobs.find(m => E.MOBS[m.kind].boss && m.awake); $('#boss').hidden = !b;
    if (b) { $('#boss span').textContent = E.MOBS[b.kind].name; $('#boss b').style.width = Math.max(0, b.hp / b.max * 100) + '%'; }
    if (key === hudKey) return; hudKey = key;
    $('#hp').textContent = Math.max(0, h.hp) + '/' + h.max; $('#en').textContent = h.cd[0] ? sec(h.cd[0]) + ' s' : 'pronta';
    bar('xp', h.xp, E.need(h.lvl), 'Nível ' + h.lvl); bar('cold', Math.max(0, left), E.coldLimit(s) / E.TICK, left > 0 ? 'Frio em ' + clock(left) : 'Frio mortal', left <= 15);
    $('#points').textContent = fmt(E.score(s)) + ' pontos'; $('#silver').textContent = fmt(s.silver) + ' de prata';
    $('#log').replaceChildren(...s.msgs.slice(-3).map(m => el('p', m)));
    const slot = (q, icon, name, state, on) => { const n = $(q); n.innerHTML = Art.runeSvg(icon); n.append(el('span', name), el('small', state)); n.classList.toggle('ready', !!on); };
    slot('#atk', 'uruz', 'Atacar', E.WEAPONS[h.weapon].name, true);
    slot('#skill', ICON[s.cls][0], c.skill[0], h.cd[0] ? sec(h.cd[0]) + ' s' : 'pronta', !h.cd[0]);
    slot('#skill2', ICON[s.cls][1], c.skill[1], !two ? 'talento' : h.cd[1] ? sec(h.cd[1]) + ' s' : 'pronta', two && !h.cd[1]); $('#skill2').classList.toggle('locked', !two);
    slot('#dash', 'raido', 'Esquiva', h.dash ? sec(h.dash) + ' s' : 'pronta', !h.dash);
    slot('#potion', 'laguz', 'Poção', h.pot + ' de 4', h.pot && h.hp < h.max);
    $('#mbag').textContent = 'Itens' + (h.bag.length ? ' ' + h.bag.length + '/' + E.BAG : ''); $('#mbag').classList.toggle('new', h.bag.some(o => E.worth(o) > E.worth(h.gear[o.slot])) || h.bag.length === E.BAG);
    $('#mtal').textContent = 'Talentos' + (h.pts ? ' +' + h.pts : ''); $('#mtal').classList.toggle('new', h.pts > 0);
    $('#realm').textContent = E.REALMS[s.floor - 1].name;
    $('#path').innerHTML = E.REALMS.map((q, i) => `<i class="${i < s.floor ? 'on' : ''}${q.boss ? ' b' : ''}"></i>`).join('');
  }

  /* ---------- janelas: o jogo para enquanto estão abertas ---------- */
  function show(name, title, ...nodes) { panel = name; release(); walk = null; const t = el('h2', title), head = el('div', null, 'head'); t.id = 'mt'; head.append(t); if (nodes[0].classList.contains('close')) head.append(nodes.shift()); const b = $('#box'); b.className = name; b.replaceChildren(head, ...nodes); $('#modal').hidden = false; }
  function closePanel() { panel = ''; $('#modal').hidden = true; acc = 0; queue = []; }
  function act(a, p) { const ok = E.step(s, a, p); if (ok) { effects(); hud(); save(); } return ok; }

  function openPause(title) {
    if (!s || s.over || s.pending) return;
    const list = el('div', null, 'stack'), keys = el('p', touchy ? 'Polegar esquerdo em qualquer lugar da metade esquerda: andar. Direita: atacar, habilidades, esquiva e poção.' : 'WASD anda, J ou F ataca, E e R habilidades, Espaço esquiva, Q poção, I itens, T talentos. Com o mouse, clique para andar ou atacar.', 'note');
    list.append(button('Continuar', 'main', closePanel), button('Itens', 'second', openBag), button('Talentos', 'second', openTalents), button('Guardar e sair', 'second', () => { save(); home(); }));
    show('pause', title || 'Pausa', el('p', 'A run fica guardada neste aparelho. Você volta exatamente deste ponto.'), list, keys);
  }

  const lines = o => {
    const l = []; const w = o.w && E.WEAPONS[o.w];
    if (w) l.push(['+' + o.pow + ' de ataque'], [w.desc]); else l.push([o.slot === 'ring' ? '+' + o.pow + ' de ataque' : o.slot === 'charm' ? '+' + o.pow * 4 + ' de vida máxima' : '+' + o.pow + ' de defesa']);
    Object.entries(o.aff).forEach(([k, v]) => l.push([E.AFFIX[k].text(v), 'aff']));
    if (o.rar === 3) l.push([E.LEGENDS[o.slot].text, 'leg']);
    if (o.set) { const q = E.SETS[o.set], n = s.st.sets[o.set] || 0; l.push([q.name + ', ' + n + ' em uso', 'set'], ['2 peças: ' + q.two, n >= 2 ? 'set' : 'off'], ['3 peças: ' + q.three, n >= 3 ? 'set' : 'off']); }
    return l;
  };
  function card(o, head, slot) {
    const c = el('div', null, 'card'); c.append(el('small', head));
    if (!o) { c.append(el('strong', slot === 'weapon' ? E.WEAPONS[s.hero.weapon].name + ' simples' : 'Vazio')); return c; }
    const n = el('strong', o.name); n.style.color = colorOf(o); c.append(n, el('small', E.SLOTS[o.slot] + ', ' + E.RARITY[o.rar].toLowerCase()));
    lines(o).forEach(([t, k]) => c.append(el('p', t, k || ''))); return c;
  }
  let sel = null;
  function openBag() {
    if (!s || s.over || s.pending) return;
    const h = s.hero, st = s.st, tile = (o, art, name, on, pick) => { const b = button(null, 'tile' + (on ? ' sel' : ''), pick); b.setAttribute('aria-label', name); if (o || art) b.append(big(o ? o.w || o.slot : art)); if (o) { b.style.setProperty('--c', colorOf(o)); if (o.better) b.append(el('i', '+')); } else b.classList.add('empty'); return b; };
    if (sel && sel.bag != null && !h.bag[sel.bag]) sel = null; if (!sel) sel = h.bag.length ? { bag: 0 } : { slot: 'weapon' };
    const left = el('div', null, 'worn'), grid = el('div', null, 'grid'), info = el('div', null, 'info'), acts = el('div', null, 'row'), facts = el('dl', null, 'stats'), extra = el('ul', null, 'combos'), forge = el('div', null, 'row forge');
    E.SLOT_IDS.forEach(k => { const d = el('div'); d.append(tile(h.gear[k], k === 'weapon' ? h.weapon : k, E.SLOTS[k] + ': ' + (h.gear[k] ? h.gear[k].name : 'vazio'), sel.slot === k, () => { sel = { slot: k }; openBag(); }), el('small', E.SLOTS[k])); left.append(d); });
    for (let i = 0; i < E.BAG; i++) { const o = h.bag[i]; if (!o) { grid.append(el('div', null, 'tile empty')); continue; } const up = E.worth(o) > E.worth(h.gear[o.slot]), t = tile(o, null, o.name, sel.bag === i, () => { sel = { bag: i }; openBag(); }); if (up) t.append(el('i', '+')); grid.append(t); }
    if (sel.bag != null) {
      const o = h.bag[sel.bag]; info.append(card(o, 'Na mochila'), card(h.gear[o.slot], 'Em uso', o.slot));
      acts.append(button('Usar', 'main', () => { act(A.EQUIP, sel.bag); openBag(); }), button('Desmanchar por ' + E.scrap(o) + ' de prata', 'second', () => { act(A.SCRAP, sel.bag); openBag(); }));
    } else info.append(card(h.gear[sel.slot], 'Em uso', sel.slot));
    [['Ataque', st.atk], ['Defesa', st.def], ['Crítico', st.crit + '%'], ['Esquiva', st.dodge + '%'], ['Ritmo', '+' + st.haste + '%'], ['Passo', '+' + st.spd + '%']].forEach(([k, v]) => { const d = el('div'); d.append(el('dt', k), el('dd', v)); facts.append(d); });
    Object.entries(E.COMBOS).forEach(([k, c]) => { const li = el('li', null, st.combos[k] ? 'on' : ''); li.append(el('b', c.name), ' ' + c.of.map(e => ({ fogo: 'Fogo', gelo: 'Gelo', raio: 'Raio' })[e]).join(' + ') + ': ' + c.text); extra.append(li); });
    Object.entries(h.runes).forEach(([k, n]) => { const li = el('li', null, 'on'); li.append(el('b', 'Runa ' + E.RUNES[k].name + (n > 1 ? ' x' + n : '')), ' ' + E.RUNES[k].desc); extra.append(li); });
    ['comuns em 1 mágico', 'mágicos em 1 raro', 'raros em 1 lendário'].forEach((t, i) => { const n = h.bag.filter(o => o.rar === i).length, b = button('Fundir 3 ' + t + ' (' + n + ')', 'second', () => { if (act(A.FUSE, i)) sel = { bag: h.bag.length - 1 }; openBag(); }); b.disabled = n < 3; forge.append(b); });
    const cols = el('div', null, 'cols'), a = el('div'), b = el('div'); a.append(left, grid, el('h3', 'Forja'), forge); b.append(info, acts, facts, el('h3', 'Combinações e runas'), extra); cols.append(a, b);
    const y = panel === 'bag' ? $('#box').scrollTop : 0; show('bag', 'Itens', button('Fechar', 'close', closePanel), cols); $('#box').scrollTop = y;
  }

  let picked = 10;
  function openTalents() {
    if (!s || s.over || s.pending) return;
    const h = s.hero, trees = el('div', null, 'trees'), t = E.talentInfo(s.cls, picked), foot = el('div', null, 'learn'), txt = el('div');
    E.BRANCHES.forEach((name, b) => {
      const col = el('div', null, 'tree'); col.append(el('h3', b === 2 ? E.CLASSES[s.cls].name : name), el('small', E.branchPts(s, b) + ' pontos'));
      E.TALENTS.forEach((q, i) => { if (q.b !== b) return; const o = E.talentInfo(s.cls, i), n = h.tal[i], open = E.branchPts(s, b) >= q.row * 2, c = button(null, 'node' + (n ? ' has' : '') + (n >= q.max ? ' full' : '') + (open ? '' : ' shut') + (E.canLearn(s, i) ? ' can' : '') + (picked === i ? ' sel' : ''), () => { picked = i; openTalents(); }); c.append(el('span', o.name), el('small', n + '/' + q.max)); col.append(c); });
      trees.append(col);
    });
    txt.append(el('strong', t.name), el('p', t.desc + '.'), el('small', h.tal[picked] >= t.max ? 'Completo.' : E.branchPts(s, t.b) < t.row * 2 ? 'Pede ' + t.row * 2 + ' pontos neste ramo.' : h.pts ? '' : 'Suba de nível para ganhar pontos.'));
    const go = button('Aprender', 'main', () => { act(A.TALENT, picked); openTalents(); }); go.disabled = !E.canLearn(s, picked); foot.append(txt, go);
    const y = panel === 'tal' ? $('#box').scrollTop : 0; show('tal', 'Talentos', button('Fechar', 'close', closePanel), el('p', h.pts ? 'Você tem ' + h.pts + (h.pts > 1 ? ' pontos' : ' ponto') + ' para gastar.' : 'Cada nível dá 1 ponto.', 'lead'), trees, foot); $('#box').scrollTop = y;
  }

  function pickOne(i) { if (!act(A.PICK + i)) return; if (s.pending) choice(); else closePanel(); }
  function choice() {
    const p = s.pending, h = s.hero, opts = el('div', null, 'opts');
    const add = (html, i, off) => { const b = button(null, '', () => pickOne(i)); b.innerHTML = html; b.disabled = !!off; opts.append(b); };
    if (p.type === 'rune') { p.opts.forEach((r, i) => add(Art.runeSvg(r) + `<strong>${E.RUNES[r].name}</strong>${E.RUNES[r].desc}`, i)); return show('pick', 'Grave uma runa', el('p', 'O efeito vale até o fim da run e se acumula.'), opts); }
    const c = Math.ceil(h.max * 3 / 10), w = E.wellCost(s);
    add(`<strong>Sangue</strong>Perde ${c} de vida e ganha uma runa`, 0, h.hp <= c); add(`<strong>Prata</strong>Paga ${w} e recupera toda a vida`, 1, s.silver < w); add('<strong>Nada</strong>Segue caminho. O poço continua aqui', 2);
    show('pick', 'Poço de Mímir', el('p', 'Odin deu um olho por um gole. O que você oferece?'), opts);
  }

  function ending() {
    const pts = E.score(s), run = { v: E.VERSION, name: hero, cls: s.cls, seed: s.seed, log: E.encode(s.log) }, wrap = el('div', null, 'end'), info = el('div'), dl = el('dl'), msg = el('p'), row = el('div', null, 'row');
    [['Fim', s.won ? s.cause : s.cause + ', em ' + E.REALMS[s.floor - 1].name], ['Tempo', clock(s.turn)], ['Vencidos', s.kills], ['Nível', s.hero.lvl]].forEach(([k, v]) => dl.append(el('dt', k), el('dd', v)));
    info.append(el('div', fmt(pts), 'big'), el('div', 'pontos de ' + hero), dl); wrap.append(big(s.cls, s.hero.weapon), info);
    const cut = ranking && ranking.length >= 5 ? ranking[4].score : -1;
    if (!Ranking.repo()) msg.textContent = 'Para registrar runs no ranking, o jogo precisa estar publicado no GitHub Pages.';
    else if (pts <= cut) msg.textContent = 'Faltaram ' + fmt(cut - pts + 1) + ' pontos para entrar nas 5 melhores.';
    else if (run.log.length > 7000) msg.textContent = 'Esta run ficou longa demais para caber no registro do GitHub.';
    else { msg.textContent = 'O GitHub vai abrir com a run preenchida. Confirme o envio, e o ranking atualiza em cerca de um minuto.'; const a = el('a', 'Registrar no GitHub', 'main'); a.href = Ranking.submitUrl(run); a.target = '_blank'; a.rel = 'noopener'; row.append(a); }
    row.append(button('Nova run', row.children.length ? 'second' : 'main', () => begin(s.cls)), button('Voltar ao início', 'second', home));
    show('over', s.won ? 'O inverno acabou' : 'A run terminou', wrap, msg, row);
  }

  /* ---------- desenho ---------- */
  let dpr = 1, scale = 1, quality = 1, slow = 0, R = 40, vw = 0, vh = 0, inset = 0, cam = null, fx = [], banner = 0, shake = 0, prev = 0, ticks = 0, frames = 0;
  const flash = new Map(), pose = new Map(), motes = Array.from({ length: 90 }, () => [Math.random(), Math.random(), .4 + Math.random()]);
  const fog = Scene.make(W, H), fogG = fog.getContext('2d'), fogPx = fogG.createImageData(W, H), fogV = new Float32Array(W * H);
  let light = Scene.make(1, 1), lightG = light.getContext('2d');
  const hash = (x, y) => ((Math.imul(x * 73 + 11, 19349663) ^ Math.imul(y * 37 + 5, 83492791) ^ s.floor * 7919) >>> 0) % 1000;

  const halos = {};
  function halo(color) { /* mancha de luz reaproveitada em toda a cena */
    if (halos[color]) return halos[color];
    const c = Scene.make(128, 128), q = c.getContext('2d'), l = q.createRadialGradient(64, 64, 0, 64, 64, 64);
    l.addColorStop(0, color); l.addColorStop(.35, color + '99'); l.addColorStop(.7, color + '2e'); l.addColorStop(1, color + '00');
    q.fillStyle = l; q.fillRect(0, 0, 128, 128);
    return (halos[color] = c);
  }

  function resize() {
    dpr = Math.min(touchy ? 1.5 : 2, devicePixelRatio || 1); scale = Math.max(.6, dpr * quality);
    const land = $('#land'), k = land.getBoundingClientRect();
    if (k.width) { land.width = Math.round(k.width * Math.min(1.5, dpr)); land.height = Math.round(k.height * Math.min(1.5, dpr)); }
    const r = $('#stage').getBoundingClientRect(); if (!r.width) return;
    vw = cv.width = Math.round(r.width * scale); vh = cv.height = Math.round(r.height * scale);
    R = Math.round(Math.max(27, Math.min(47, Math.min(r.width / 12, r.height / 8.6))) * scale / 2) * 2;
    inset = getComputedStyle($('#hud')).position === 'absolute' ? Math.min(90, r.height * .1) * scale : 0;
    light = Scene.make(vw / 8, vh / 8); lightG = light.getContext('2d'); cam = null;
  }
  const ro = new ResizeObserver(resize); ro.observe($('#stage')); ro.observe($('#land'));

  /* o que os efeitos precisam saber do quadro atual */
  const view = { R: 40, quality: 1, px: (x, y) => px(x, y), py: (x, y) => py(x, y), onGround: (x, y, fn) => onGround(x, y, fn), open: (x, y) => isFloor(E.cell(x), E.cell(y)), shake: v => { if (!calm) shake = Math.max(shake, v); }, x0: 0, x1: 0, y0: 0, y1: 0 };
  const burst = (x, y, color, n, v) => FX.sparks(x, y, color, n, v);
  const add2 = p => fx.push({ k: 'ghost', x: p.x, y: p.y, f: p.f, at: performance.now(), d: 280 });
  let combo = 1;
  function swingFx(e, w) {
    combo = -combo; const a = Math.atan2(e.ay, e.ax), q = s.st, c = q.fogo ? '#ff8a34' : q.gelo ? '#8fdcff' : q.raio ? '#9fb4ff' : s.hero.fury ? '#ff5a2a' : '#ffd9a8', me = () => pose.get(0) || s.hero;
    if (e.w === 'lanca') return FX.shape('air', 200, (v, g) => { const p = me(); g.save(); g.translate(0, -R * .85); onGround(p.x, p.y, () => { g.rotate(a); g.globalCompositeOperation = 'lighter'; const n = .4 + (w.range + .5) * Math.min(1, v * 2.6), b = .4 + (w.range + .5) * Math.max(0, v * 1.7 - .6); for (const [k, z, l] of [[c, .3, .5], ['#ffffff', .1, 1]]) { g.globalAlpha = (1 - v) * l; g.fillStyle = k; g.beginPath(); g.moveTo(b, 0); g.lineTo(n * .8, -z * .5); g.lineTo(n + .2, 0); g.lineTo(n * .8, z * .5); g.fill(); } }); g.restore(); });
    FX.slash({ at: me, a, arc: e.w === 'machado' ? 1.75 : e.w === 'martelo' ? 1.25 : 1.05, r: w.range + .2, c, d: e.w === 'adagas' ? 150 : e.w === 'martelo' ? 280 : 220, dir: combo });
    if (e.w === 'martelo') { const x = e.x + e.ax, y = e.y + e.ay; FX.shock(x, y, .9, '#ffcf90', 300, .4); FX.rocks(x, y, 4, 1.8); }
  }
  const BALL = { bola: () => s.cls === 'n' ? '#5dff9a' : '#6fd4ff', flecha: () => '#e8dcc0', faca: () => '#cfd8dc', seta: () => '#c58bff', veneno: () => '#7dff5a' };
  function effects() {
    const h = s.hero, now = performance.now(), add = o => fx.push(Object.assign({ at: now, d: 320 }, o)), text = (x, y, t, c, size) => add({ k: 'text', x: x + (Math.random() - .5) * .3, y, t, c, size: size || 1, d: 750 });
    const cast = s.ev.find(e => e.t === 'skill'), from = s.ev.find(e => e.t === 'blink'), me = () => pose.get(0) || s.hero;
    for (const e of s.ev) {
      const t = e.t;
      if (t === 'skill') FX.skill(e, me, s, from);
      else if (t === 'hit') {
        flash.set(e.id, now); const crit = e.tag === 'crit', c = { bolt: '#8fdcff', burn: '#ff9a4d', ball: BALL.bola(), skill: '#ffc070', ally: '#6fffa8' }[e.tag] || '#ffd9a0';
        if (e.tag === 'burn') FX.flames(e.x, e.y, .25, 3); else if (e.tag !== 'ball') { FX.impact(e.x, e.y, c, crit ? 1.25 : .7); FX.sparks(e.x, e.y, c, crit ? 14 : 5, crit ? 6 : 4); }
        if (crit) { FX.hold(38); shake = calm ? 0 : Math.max(shake, 4); }
        text(e.x, e.y, e.v, { crit: '#ffd75e', burn: '#ff9a4d', bolt: '#a9e6f5', skill: '#ffc98a', ally: '#8fe8b0' }[e.tag] || '#fff', crit ? 1.6 : e.tag === 'burn' ? .75 : 1);
      }
      else if (t === 'hurt') { flash.set(0, now); text(h.x, h.y, '-' + e.v, '#ff7a66', 1.2); shake = calm ? 0 : Math.min(11, 4 + e.v / 3); FX.sparks(h.x, h.y, '#ff6a4a', 8, 4); FX.flash('#a01008', .13, 200); }
      else if (t === 'heal') { text(h.x, h.y, '+' + e.v, '#b6ea8c'); if (e.v > 8) { FX.motes(h.x, h.y, .6, 22, '#a8ff8a'); FX.shock(h.x, h.y, 1.1, '#9aff7a', 480, .4); FX.lamp(h.x, h.y, 3, '#9aff7a', 500); } }
      else if (t === 'dodge') { text(h.x, h.y, 'esquivou', '#fff', .8); FX.smoke(h.x, h.y, '#8a8a94', 3, .5); }
      else if (t === 'block') { text(h.x, h.y, 'bloqueou', '#ffe2a0', .8); FX.impact(h.x, h.y, '#ffd080', 1.2); FX.sparks(h.x, h.y, '#ffe6b0', 10, 5); FX.shock(h.x, h.y, 1.1, '#ffd080', 260, .3); }
      else if (t === 'level') { text(h.x, h.y - .3, 'nível ' + h.lvl, '#ffd75e', 1.3); FX.beam(h.x, h.y, .55, '#ffc04a', 1000); FX.circle(h.x, h.y, 1.3, '#ffc04a', 1100, { at: me }); FX.motes(h.x, h.y, .9, 28, '#ffe08a'); FX.flash('#ffd070', .12, 340); toast('+1 ponto de talento'); }
      else if (t === 'revive') { FX.beam(h.x, h.y, .8, '#ffd9a0', 1500); FX.shock(h.x, h.y, 3.4, '#ffe6c0', 800, 1.2); FX.motes(h.x, h.y, 1.2, 40, '#ffe6c0'); FX.flash('#fff0d8', .4, 600); }
      else if (t === 'loot') { FX.sparks(e.x, e.y, RAR[e.rar], 8 + e.rar * 8, 4); if (e.rar > 1) FX.beam(e.x, e.y, .2 + e.rar * .1, RAR[e.rar], 700 + e.rar * 300); if (e.rar === 3) { FX.circle(e.x, e.y, .9, '#ff8a2a', 1500); FX.flash('#ff8a2a', .12, 400); } }
      else if (t === 'item') FX.motes(h.x, h.y, .4, 7, '#ffe7a8');
      else if (t === 'full') toast('Mochila cheia: use, desmanche ou funda itens');
      else if (t === 'die') { const boss = E.MOBS[e.kind].boss, z = Math.round(R * 2.75 * (boss ? 1.75 : 1)), c = e.kind === 'brasa' ? '#ff8a30' : e.kind === 'espectro' ? '#7fd8ff' : '#ff7a4a'; FX.shatter(Art.sprite(e.kind, z), e.x, e.y, z, c); FX.smoke(e.x, e.y, '#3a3034', boss ? 20 : 4, boss ? 2 : .7); FX.scorch(e.x, e.y, boss ? 1.8 : .6, 7000); if (boss) { FX.shock(e.x, e.y, 5, '#ffb060', 900, 1.6); FX.crack(e.x, e.y, 3, '#ff7a30', 9000); FX.sparks(e.x, e.y, '#ffd080', 60, 9); FX.beam(e.x, e.y, 1, '#ffb060', 1500); FX.flash('#ffe0b0', .5, 700); FX.hold(160); shake = calm ? 0 : 18; } }
      else if (t === 'bolt') FX.strikeSky(e.x, e.y);
      else if (t === 'arc') { FX.lightning([e.x, e.y, 1], [e.x2, e.y2, 1], '#6fc8ff', 260, .9, 2); FX.lamp(e.x2, e.y2, 3, '#9fdcff', 240); }
      else if (t === 'puff') FX.burstBall(e.x, e.y, (BALL[e.kind] || BALL.flecha)(), e.kind === 'bola' || e.kind === 'veneno');
      else if (t === 'slam') FX.slam(e.z, e.fire);
      else if (t === 'boom') { if (!cast) { if (e.fire) FX.slam({ x: e.x, y: e.y, r: e.r }, true); else { FX.shock(e.x, e.y, e.r * 1.2, '#ffb050', 400, .7); FX.crack(e.x, e.y, e.r, '#ff9a3a', 3600); FX.rocks(e.x, e.y, 10, 3); view.shake(6); } } }
      else if (t === 'dash') { FX.smoke(e.x, e.y, '#8a7c70', 6, .9, .7); for (let i = 0; i < 6; i++) setTimeout(() => { if (s) { const p = me(); add2(p); } }, i * 32); }
      else if (t === 'swing') { const p = pose.get(0); if (p) { p.lx = e.ax * .22; p.ly = e.ay * .22; p.f = Math.sign(e.ax - e.ay) || p.f; } const w = E.WEAPONS[e.w]; if (w.shot) { FX.sparks(e.x + e.ax * .5, e.y + e.ay * .5, w.shot === 'bola' ? BALL.bola() : '#ffe6b0', 4, 2, 1); FX.lamp(e.x, e.y, 1.8, w.shot === 'bola' ? BALL.bola() : '#ffe0a0', 160); } else swingFx(e, w); }
      else if (t === 'lunge') { const p = pose.get(e.id); if (p) { p.lx = e.dx * .4; p.ly = e.dy * .4; const x = p.x + e.dx * .7, y = p.y + e.dy * .7; for (const k of [-.13, 0, .13]) FX.shape('air', 170, (v, q) => { q.globalCompositeOperation = 'lighter'; q.globalAlpha = 1 - v; q.strokeStyle = '#ffb8a0'; q.lineCap = 'round'; q.lineWidth = R * .07 * (1 - v); const X = px(x, y) + k * R * 2, Y = py(x, y) - R; q.beginPath(); q.moveTo(X + R * .3, Y - R * .4); q.quadraticCurveTo(X + R * .1, Y, X - R * .3, Y - R * .4 + R * .9 * Math.min(1, v * 2)); q.stroke(); }); } }
      else if (t === 'howl') { FX.shock(e.x, e.y, 4, '#ff5a3a', 900, .5); FX.shock(e.x, e.y, 2.6, '#ff8a5a', 700, .4); view.shake(9); }
      else if (t === 'wake') { const m = s.mobs.find(o => o.id === e.id); if (m) text(m.x, m.y, '!', '#ff7a66', 1.4); }
    }
    if (fx.length > 90) fx = fx.slice(-90);
  }

  const isFloor = (x, y) => x >= 0 && y >= 0 && x < W && y < H && s.map[at(x, y)] !== E.WALL;
  const px = (x, y) => (x - y) * R, py = (x, y) => (x + y) * R / 2;
  /* parede que taparia o piso atrás dela fica rebaixada */
  const lowWall = (x, y) => isFloor(x - 1, y) || isFloor(x, y - 1) || isFloor(x - 1, y - 1) || isFloor(x - 2, y - 1) || isFloor(x - 1, y - 2) || isFloor(x - 2, y - 2);
  const torchAt = (x, y) => (isFloor(x, y + 1) || isFloor(x + 1, y)) && !lowWall(x, y) && hash(x, y) % 4 === 0;
  /* desenha no plano do chão: 1 unidade vale 1 casa */
  function onGround(x, y, fn) { g.save(); g.transform(R, R / 2, -R, R / 2, px(x, y), py(x, y)); fn(); g.restore(); }
  function diamond(x, y, k) { const X = px(x, y), Y = py(x, y); g.beginPath(); g.moveTo(X, Y - R / 2 * k); g.lineTo(X + R * k, Y); g.lineTo(X, Y + R / 2 * k); g.lineTo(X - R * k, Y); g.closePath(); }
  const oval = (col, X, Y, rx, ry) => { g.fillStyle = col; g.beginPath(); g.ellipse(X, Y, rx * R, ry * R, 0, 0, 7); g.fill(); };

  function flame(x, y, z, color, t) {
    g.fillStyle = '#0c0808'; g.beginPath(); g.moveTo(x - z * .13, y - z * .02); g.lineTo(x + z * .13, y - z * .02); g.lineTo(x + z * .05, y + z * .14); g.lineTo(x + z * .025, y + z * .34); g.lineTo(x - z * .025, y + z * .34); g.lineTo(x - z * .05, y + z * .14); g.fill(); g.strokeStyle = '#6b5a48'; g.lineWidth = z * .025; g.beginPath(); g.moveTo(x - z * .13, y - z * .02); g.lineTo(x + z * .13, y - z * .02); g.stroke();
    g.save(); g.globalCompositeOperation = 'lighter'; const cold = !/^#ff/.test(color);
    for (let i = 0; i < 5; i++) { const u = calm ? i / 5 : ((t / 620 + i / 5) % 1), w = z * (.24 - u * .15), X = x + (calm ? 0 : Math.sin(t / 130 + i * 2) * z * .05 * u), Y = y - z * (.04 + u * .42); g.globalAlpha = (1 - u) * .95; g.drawImage(cold ? FX.glow(color) : FX.fire(u < .4 ? 0 : 1), X - w, Y - w * 1.4, 2 * w, 2.7 * w); }
    g.globalAlpha = .3; g.drawImage(halo(color), x - z * .9, y - z * 1.1, z * 1.8, z * 1.8); g.restore();
  }
  function groundCell(x, y, set, now) {
    const c = s.map[at(x, y)], n = hash(x, y), X = px(x, y), Y = py(x, y);
    g.drawImage(set.floor[n % 12], X - R - 1, Y - R / 2 - 1);
    if (c === E.LAVA) {
      const w = calm ? 0 : Math.sin(now / 700 + n) * .04;
      diamond(x, y, 1); g.fillStyle = '#1c0705'; g.fill(); oval('#8f220c', X, Y, .78, .39); oval('#e2561a', X, Y, .6 + w, .29 - w / 2); oval('#ffb347', X, Y - R * .03, .32 - w, .13 + w / 2);
    } else if (c === E.STAIRS) {
      const col = s.locked ? '#a5201a' : '#ff5a2a';
      onGround(x, y, () => { g.strokeStyle = col; g.lineWidth = .05; g.beginPath(); g.arc(0, 0, .46, 0, 7); g.moveTo(.34, 0); g.arc(0, 0, .34, 0, 7); g.stroke(); const t = calm || s.locked ? 0 : now / 1400; for (let i = 0; i < 6; i++) { const a = t + i * 1.0472; g.beginPath(); g.moveTo(Math.cos(a) * .34, Math.sin(a) * .34); g.lineTo(Math.cos(a) * .46, Math.sin(a) * .46); g.stroke(); } });
    } else if (n % 23 === 0 && c === E.FLOOR) { /* ossos */
      g.strokeStyle = '#8d846e'; g.lineCap = 'round'; g.lineWidth = R * .06; g.beginPath(); g.moveTo(X - R * .3, Y); g.lineTo(X + R * .05, Y + R * .12); g.moveTo(X - R * .2, Y + R * .14); g.lineTo(X + R * .1, Y - R * .02); g.stroke();
      oval('#9b9179', X + R * .25, Y, .12, .11); oval('#120d0c', X + R * .21, Y, .03, .035); oval('#120d0c', X + R * .3, Y, .03, .035);
    }
  }
  /* estandartes, escudos, correntes e raízes nas paredes altas */
  function dress(x, y, n, X, Y, h, L, now, dim) {
    if (torchAt(x, y)) return; const left = isFloor(x, y + 1), right = isFloor(x + 1, y); if (!left && !right) return; const side = left ? -1 : 1, k = n % 13; if (k > 5) return;
    g.save(); g.transform(R, side < 0 ? R / 2 : -R / 2, 0, h, side < 0 ? X - R : X, side < 0 ? Y - h : Y + R / 2 - h); /* plano da face: 0 a 1 */
    if (k < 2) { const c = ['#6d1a14', '#23405a', '#5a4a1c'][n % 3], w = calm ? 0 : Math.sin(now / 700 + n) * .02; g.fillStyle = '#1a1210'; g.fillRect(.22, .12, .56, .035); g.fillStyle = c; g.beginPath(); g.moveTo(.28, .14); g.lineTo(.72, .14); g.lineTo(.72 + w, .74); g.lineTo(.5 + w, .88); g.lineTo(.28 + w, .74); g.fill(); g.strokeStyle = '#c9a45a'; g.lineWidth = .022; g.stroke(); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(.36, .15, .06, .6); g.fillRect(.6, .15, .05, .6); g.save(); g.translate(.41 + w, .28); g.scale(.018, .022); g.strokeStyle = '#e8cf98'; g.lineWidth = 1.9; const ids = Object.keys(Art.RUNE_PATHS); g.stroke(new Path2D(Art.RUNE_PATHS[ids[n % ids.length]])); g.restore(); }
    else if (k === 2) { g.fillStyle = '#3a1512'; g.strokeStyle = '#7d888e'; g.lineWidth = .04; g.beginPath(); g.ellipse(.5, .44, .25, .22, 0, 0, 7); g.fill(); g.stroke(); g.lineWidth = .025; g.beginPath(); g.moveTo(.25, .44); g.lineTo(.75, .44); g.moveTo(.5, .22); g.lineTo(.5, .66); g.stroke(); g.fillStyle = '#9aa5aa'; g.beginPath(); g.ellipse(.5, .44, .07, .06, 0, 0, 7); g.fill(); }
    else if (k === 3) { g.strokeStyle = '#565f64'; g.lineWidth = .028; for (const [a, b] of [[.36, .7], [.62, .5]]) for (let i = 0; i < b * 10; i++) { g.beginPath(); g.ellipse(a, .08 + i * .095, i % 2 ? .012 : .034, .045, 0, 0, 7); g.stroke(); } }
    else if (k === 4 && L.moss) { g.strokeStyle = '#2c2216'; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { g.lineWidth = .05 - i * .008; g.beginPath(); g.moveTo(.2 + i * .19, 0); g.bezierCurveTo(.1 + i * .22, .3, .35 + i * .16, .45, .18 + i * .2, .62 + i % 2 * .24); g.stroke(); } g.fillStyle = L.moss; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(.16 + (i * .37) % .7, .1 + (i * .23) % .6, .035, .025, i, 0, 7); g.fill(); } }
    else if (k === 5) { g.strokeStyle = L.fire; g.lineWidth = .02; g.globalAlpha = .5 + (calm ? 0 : .25 * Math.sin(now / 600 + n)); g.save(); g.translate(.4, .25); g.scale(.02, .026); g.lineWidth = 1.8; const ids = Object.keys(Art.RUNE_PATHS); g.stroke(new Path2D(Art.RUNE_PATHS[ids[n % ids.length]])); g.restore(); }
    if (dim > .02) { g.globalAlpha = dim; g.fillStyle = '#050406'; if (k < 5) g.fillRect(.2, .06, .6, .84); }
    g.restore();
  }
  /* miudezas do chão: capim, cogumelos, pedras soltas, velas e moedas */
  function prop(x, y, n, X, Y, L, now, dim) {
    const k = (n * 7) % 37, a = Math.max(.2, 1 - dim * 1.2); if (k > 6) return; const ox = ((n % 5) - 2) * R * .13, oy = ((n % 3) - 1) * R * .1; g.save(); g.globalAlpha = a; g.translate(X + ox, Y + oy); g.lineCap = 'round';
    if (L.moss && k < 4) { const w = calm ? 0 : Math.sin(now / 800 + n) * R * .03; for (let i = 0; i < 9; i++) { const u = (i - 4) * R * .055, z = R * (.2 + ((n + i * 13) % 7) * .035); g.strokeStyle = i % 3 ? L.moss : '#8a9a52'; g.lineWidth = R * .035; g.beginPath(); g.moveTo(u, R * .05 * (i % 2)); g.quadraticCurveTo(u * 1.1, -z * .6, u * 1.7 + w, -z); g.stroke(); } if (k === 1) for (const [u, z, s] of [[-.2, .2, .1], [.16, .3, .13]]) { g.fillStyle = '#d8ccb0'; g.fillRect(u * R - R * .025, -z * R, R * .05, z * R); g.fillStyle = n % 2 ? '#a83424' : '#4f8a9a'; g.beginPath(); g.ellipse(u * R, -z * R, s * R, s * R * .7, 0, Math.PI, 0); g.fill(); g.fillStyle = '#ffffffaa'; g.beginPath(); g.arc(u * R - s * R * .3, -z * R - s * R * .3, R * .02, 0, 7); g.arc(u * R + s * R * .3, -z * R - s * R * .25, R * .016, 0, 7); g.fill(); } }
    else if (k < 5) for (let i = 0; i < 5; i++) { const u = ((n * (i + 3)) % 11 - 5) * R * .06, v = ((n * (i + 5)) % 7 - 3) * R * .04, z = R * (.05 + ((n + i * 5) % 5) * .016); g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(u + z * .3, v + z * .3, z * 1.3, z * .6, 0, 0, 7); g.fill(); g.fillStyle = L.face; g.beginPath(); g.moveTo(u - z, v); g.lineTo(u - z * .4, v - z); g.lineTo(u + z * .7, v - z * .8); g.lineTo(u + z, v); g.lineTo(u, v + z * .5); g.fill(); g.fillStyle = 'rgba(255,230,195,.28)'; g.beginPath(); g.moveTo(u - z, v); g.lineTo(u - z * .4, v - z); g.lineTo(u + z * .7, v - z * .8); g.lineTo(u, v - z * .2); g.fill(); }
    else if (k === 5 && n % 3 === 0) for (const [u, z] of [[-.13, .2], [.02, .32], [.15, .15]]) { g.fillStyle = '#cfc2a0'; g.fillRect(u * R - R * .04, -z * R, R * .08, z * R + R * .04); g.fillStyle = '#8f8468'; g.fillRect(u * R + R * .01, -z * R, R * .03, z * R + R * .04); if (dim < .3) { const f = calm ? 1 : .85 + .15 * Math.sin(now / 70 + u * 40); g.globalCompositeOperation = 'lighter'; g.drawImage(FX.fire(0), u * R - R * .09 * f, -z * R - R * .24 * f, R * .18 * f, R * .28 * f); g.globalCompositeOperation = 'source-over'; } }
    else if (k === 6 && L.inlay) for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#e8bf5a' : '#b98a34'; g.beginPath(); g.ellipse(((n * (i + 2)) % 9 - 4) * R * .06, ((n * (i + 7)) % 5 - 2) * R * .05, R * .06, R * .032, 0, 0, 7); g.fill(); }
    g.restore();
  }
  function standing(x, y, set, L, now) {
    const i = at(x, y), c = s.map[i], n = hash(x, y), X = px(x, y), Y = py(x, y), dim = Math.min(.8, fogV[i] * 1.15);
    if (c === E.WALL) {
      const low = lowWall(x, y), img = low ? set.low[n % 4] : set.tall[n % 6], h = low ? set.LOW : set.H, a = X - R, b = Y - R / 2 - h;
      g.drawImage(img, a, b); if (dim > .02) { g.globalAlpha = dim; g.drawImage(img.dark, a, b); g.globalAlpha = 1; }
      if (!low) dress(x, y, n, X, Y, h, L, now, dim);
      if (!low && torchAt(x, y) && dim < .5) flame(X + (isFloor(x, y + 1) ? -1 : 1) * R * .5, Y + R * .25 - h * .5, R * 1.1, L.fire, now + n * 50);
      return;
    }
    if (c === E.STAIRS) {
      if (s.locked) { p3(X, Y, R, '#3d3836'); g.strokeStyle = '#a5201a'; g.lineWidth = R * .07; g.beginPath(); g.moveTo(X, Y - R * 1.25); g.lineTo(X, Y - R * .55); g.moveTo(X - R * .16, Y - R * 1.05); g.lineTo(X + R * .16, Y - R * .8); g.stroke(); return; }
      const t = calm ? 0 : now / 500; g.save(); g.globalCompositeOperation = 'lighter';
      g.drawImage(halo('#ff4a1e'), X - R * 1.1, Y - R * 2.2, R * 2.2, R * 2.7);
      for (let k = 0; k < 5; k++) { g.strokeStyle = ['#ff3a12', '#ff7a2a', '#ffb45a', '#ff5a1e', '#ffe0a0'][k]; g.lineWidth = R * .07; g.beginPath(); g.ellipse(X, Y - R * .85, R * (.52 - k * .09), R * (.86 - k * .15), 0, t * (1 + k * .4), t * (1 + k * .4) + 4.2); g.stroke(); }
      g.restore(); return;
    }
    if (c === E.WELL || c === E.DRYWELL) {
      oval('rgba(0,0,0,.5)', X, Y + R * .06, .72, .36); g.fillStyle = '#2d2a28'; g.beginPath(); g.ellipse(X, Y, R * .6, R * .3, 0, 0, Math.PI); g.lineTo(X - R * .6, Y - R * .34); g.ellipse(X, Y - R * .34, R * .6, R * .3, 0, Math.PI, 0, true); g.lineTo(X + R * .6, Y); g.fill();
      oval('#5d5750', X, Y - R * .34, .6, .3); oval('#0b0909', X, Y - R * .34, .46, .22);
      if (c === E.WELL) { oval('#14556b', X, Y - R * .3, .42, .19); oval('#7fe4ff', X, Y - R * .31, .24 + (calm ? 0 : .03 * Math.sin(now / 400)), .09); }
      return;
    }
    if (c === E.FLOOR && dim < .75) prop(x, y, n, X, Y, L, now, dim);
    if (c === E.FLOOR && L.crystal && n % 17 === 0) {
      g.lineWidth = R * .03; g.strokeStyle = '#08060c';
      [[-.24, .55], [.04, .95], [.28, .6]].forEach(([dx, k]) => { const q = X + dx * R, z = k * R; [[0, L.crystal], [1, '#0006']].forEach(([half, col]) => { g.fillStyle = col; g.beginPath(); g.moveTo(q, Y - z); g.lineTo(q + R * .13, Y - z * .65); g.lineTo(q + R * .08, Y + R * .08); g.lineTo(half ? q : q - R * .08, Y + R * .08); if (!half) g.lineTo(q - R * .13, Y - z * .65); g.closePath(); g.fill(); if (!half) g.stroke(); }); });
    }
  }
  /* laje de pedra que sela a passagem */
  function p3(X, Y, z, col) { g.fillStyle = col; g.strokeStyle = '#0a0808'; g.lineWidth = z * .05; g.beginPath(); g.moveTo(X - z * .5, Y + z * .1); g.lineTo(X - z * .44, Y - z * 1.3); g.quadraticCurveTo(X, Y - z * 1.8, X + z * .44, Y - z * 1.3); g.lineTo(X + z * .5, Y + z * .1); g.closePath(); g.fill(); g.stroke(); }

  /* figura de pé. walkT: fase da passada, levanta um pé de cada vez */
  function draw(id, x, y, k, o) {
    o = o || {};
    const size = Math.round(R * 2.75 * (k || 1)), img = Art.sprite(id, size, o.weapon, o.white), n = img.width, hip = Math.round(n * .7);
    g.save(); g.translate(px(x, y), py(x, y) + R * .14 - (o.up || 0) * R);
    if (o.f === -1) g.scale(-1, 1);
    if (o.lean) g.rotate(o.lean);
    if (o.sq) g.scale(1 - o.sq * .5, 1 + o.sq);
    const X = -size / 2, Y = -size * .945;
    if (o.walk) {
      const a = Math.max(0, o.walk) * n * .055, b = Math.max(0, -o.walk) * n * .055, half = n >> 1, low = n - hip;
      g.drawImage(img, 0, 0, n, hip + 1, X, Y, n, hip + 1); g.drawImage(img, 0, hip, half, low, X, Y + hip, half, low - a); g.drawImage(img, half, hip, n - half, low, X + half, Y + hip, n - half, low - b);
    } else g.drawImage(img, X, Y);
    g.restore();
  }
  function label(X, Y, text, color) {
    g.font = '700 ' + Math.round(Math.max(12 * scale, R * .33)) + 'px "Alegreya Sans",sans-serif'; g.textAlign = 'center';
    const w = g.measureText(text).width, h = Math.max(17 * scale, R * .46);
    g.fillStyle = 'rgba(5,3,4,.84)'; g.fillRect(X - w / 2 - h * .3, Y - h, w + h * .6, h); g.fillStyle = color; g.fillText(text, X, Y - h * .28);
  }

  /* orbes de vida e energia */
  const level = { hporb: 1, enorb: 1 };
  function orb(id, want, a, b, now) {
    const c = $('#' + id), q = c.getContext('2d'), z = c.width, m = z / 2, k = z * .4;
    level[id] += (want - level[id]) * (calm ? 1 : .4);
    q.clearRect(0, 0, z, z);
    q.fillStyle = '#2a2522'; q.beginPath(); q.arc(m, m, z * .485, 0, 7); q.fill(); q.lineWidth = z * .035; q.strokeStyle = '#6b6158'; q.beginPath(); q.arc(m, m, z * .455, 0, 7); q.stroke(); q.strokeStyle = '#0c0909'; q.lineWidth = z * .02; q.stroke();
    for (let i = 0; i < 8; i++) { const t = i * .785 + .39; q.fillStyle = '#8f8270'; q.beginPath(); q.arc(m + Math.cos(t) * z * .458, m + Math.sin(t) * z * .458, z * .022, 0, 7); q.fill(); }
    q.save(); q.beginPath(); q.arc(m, m, k, 0, 7); q.clip(); q.fillStyle = '#0a0607'; q.fillRect(0, 0, z, z);
    const top = m + k - 2 * k * level[id], l = q.createLinearGradient(0, m - k, 0, m + k); l.addColorStop(0, a); l.addColorStop(1, b); q.fillStyle = l;
    q.beginPath(); q.moveTo(0, z); q.lineTo(0, top); for (let x = 0; x <= z; x += 8) q.lineTo(x, top + (calm ? 0 : Math.sin(x / 19 + now / 380) * 3 + Math.sin(x / 11 - now / 270) * 2)); q.lineTo(z, z); q.fill();
    q.globalAlpha = .28; q.fillStyle = '#000'; for (let i = 0; i < 4; i++) { q.beginPath(); q.ellipse(m + Math.sin(now / 1900 + i * 2) * k * .6, m + k * .3 + Math.cos(now / 1500 + i) * k * .5, k * .4, k * .16, i, 0, 7); q.fill(); }
    q.globalAlpha = 1; const sh = q.createRadialGradient(m, m, k * .5, m, m, k); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.72)'); q.fillStyle = sh; q.fillRect(0, 0, z, z);
    q.fillStyle = 'rgba(255,255,255,.26)'; q.beginPath(); q.ellipse(m - k * .3, m - k * .52, k * .4, k * .2, -.5, 0, 7); q.fill(); q.restore();
  }

  function lerp(id, o, a) { const p = last.get(id); return p && Math.abs(p[0] - o.x) + Math.abs(p[1] - o.y) < 2.5 ? { x: p[0] + (o.x - p[0]) * a, y: p[1] + (o.y - p[1]) * a } : { x: o.x, y: o.y }; }
  /* junta posição interpolada com passada, giro e recuo do golpe */
  function pos(id, o, a, dt) {
    const q = lerp(id, o, a); let p = pose.get(id);
    if (!p) pose.set(id, p = { x: q.x, y: q.y, f: 1, w: 0, m: 0, lx: 0, ly: 0 });
    const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), v = dt ? d / dt * 1000 : 0;
    p.m += ((v > .5 && d < 1 ? 1 : 0) - p.m) * Math.min(1, dt / 70); p.w += Math.min(d, .4) * 5.2;
    if (Math.abs(dx - dy) > .012) p.f = Math.sign(dx - dy);
    p.x = q.x; p.y = q.y; const k = Math.exp(-dt / 60); p.lx *= k; p.ly *= k;
    return p;
  }
  function iceBlock(x, y, k) { const X = px(x, y), Y = py(x, y) + R * .15, w = R * .62 * k, z = R * 1.5 * k; g.save(); g.globalAlpha = .42; g.fillStyle = '#a9e4ff'; g.strokeStyle = '#eafaff'; g.lineWidth = R * .04; g.beginPath(); g.moveTo(X - w, Y - z * .1); g.lineTo(X - w * .85, Y - z * .8); g.lineTo(X - w * .2, Y - z); g.lineTo(X + w * .7, Y - z * .86); g.lineTo(X + w, Y - z * .2); g.lineTo(X + w * .3, Y + R * .08); g.closePath(); g.fill(); g.globalAlpha = .8; g.stroke(); g.beginPath(); g.moveTo(X - w * .2, Y - z); g.lineTo(X - w * .05, Y - z * .3); g.lineTo(X - w, Y - z * .1); g.moveTo(X - w * .05, Y - z * .3); g.lineTo(X + w, Y - z * .2); g.stroke(); g.restore(); }
  /* Muralha: escudos de luz girando em volta */
  function shieldFx(X, Y, now, left) {
    g.save(); g.globalCompositeOperation = 'lighter'; const al = Math.min(1, left / 15); const l = g.createRadialGradient(X, Y - R * .95, R * .5, X, Y - R * .95, R * 1.4); l.addColorStop(0, '#ffcf6a00'); l.addColorStop(.8, '#ffcf6a33'); l.addColorStop(1, '#ffcf6a00'); g.fillStyle = l; g.globalAlpha = al; g.beginPath(); g.ellipse(X, Y - R * .95, R * 1.1, R * 1.4, 0, 0, 7); g.fill();
    for (let i = 0; i < 5; i++) { const a = now / 420 + i * 1.2566, c = Math.cos(a), d = Math.sin(a), w = R * .36 * (.35 + .65 * Math.abs(d)), x = X + c * R * 1.02, y = Y - R * .9 + d * R * .3, z = R * .5; g.globalAlpha = al * (d > 0 ? 1 : .4); g.fillStyle = '#ffcf6a55'; g.strokeStyle = '#fff0c8'; g.lineWidth = R * .045; g.beginPath(); g.moveTo(x - w, y - z); g.lineTo(x + w, y - z); g.lineTo(x + w, y + z * .1); g.quadraticCurveTo(x + w * .8, y + z * .7, x, y + z); g.quadraticCurveTo(x - w * .8, y + z * .7, x - w, y + z * .1); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x, y - z * .6); g.lineTo(x, y + z * .55); g.moveTo(x - w * .6, y - z * .15); g.lineTo(x + w * .6, y - z * .15); g.stroke(); }
    g.restore();
  }
  /* estados que soltam partículas: fogo, gelo, veneno, fúria, tochas, lava e passagem */
  let auraAt = 0;
  function auras(now, dt, hp) {
    if (calm || panel || s.pending || now - auraAt < 55) return; auraAt = now; const h = s.hero, n = s.cls === 'n', ran = Math.random;
    for (const m of s.mobs) if (E.sees(s, m)) { if (m.burn) { if (n && !s.st.fogo) FX.motes(m.x, m.y, .35, 1, '#7dff5a', .7); else FX.flames(m.x, m.y, .32, 1, 1.1); } if (m.slow && ran() < .4) FX.many(1, () => ({ x: m.x + (ran() - .5) * .6, y: m.y + (ran() - .5) * .6, z: ran() * 1.4, vz: -.5, d: 600, size: .09, kind: 'glow', c: '#cfeeff' })); if (m.kind === 'brasa') FX.flames(m.x, m.y, .25, 1, 1.6); if (m.kind === 'espectro' && ran() < .5) FX.smoke(m.x, m.y, '#3f7088', 1, .4, .5); if (m.kind === 'fenrir' && ran() < .6) FX.smoke(m.x, m.y, '#5a1a14', 1, .9, .6); }
    if (h.fury) { FX.flames(hp.x - .12, hp.y - .12, .5, 1, 1.2, .6); if (ran() < .6) add2(hp); }
    for (const a of s.allies) if (ran() < .4) FX.motes(a.x, a.y, .3, 1, '#4dff9a', .7);
    if (h.rush > 0) FX.smoke(hp.x, hp.y, '#8a7c70', 1, .5, .6);
    const cx = E.cell(hp.x), cy = E.cell(hp.y); for (let y = cy - 6; y <= cy + 6; y++) for (let x = cx - 6; x <= cx + 6; x++) { if (x < 0 || y < 0 || x >= W || y >= H || !s.seen[at(x, y)]) continue; const c = s.map[at(x, y)]; if (c === E.LAVA && ran() < .06) { FX.many(1, () => ({ x: x + ran() * .6 - .3, y: y + ran() * .6 - .3, z: .05, vz: 1.4 + ran(), drag: .3, d: 900, size: .1, kind: 'glow', c: '#ff8a30', wave: 1 })); } else if (c === E.STAIRS && !s.locked && ran() < .7) { const a = ran() * 6.28; FX.many(1, () => ({ x: x + Math.cos(a) * .55, y: y + Math.sin(a) * .55, z: 0, vx: -Math.sin(a) * .9, vy: Math.cos(a) * .9, vz: 1.5, drag: .2, d: 1000, size: .13, kind: 'glow', c: ran() < .5 ? '#ff7a2a' : '#ffd08a' })); } else if (c === E.WELL && ran() < .15) FX.motes(x, y, .3, 1, '#7fe4ff', .6); else if (c === E.WALL && torchAt(x, y) && ran() < .12) FX.many(1, () => ({ x: x + .5, y: y + .5, z: 1.1, vx: ran() * .4 - .2, vy: ran() * .4 - .2, vz: .9, drag: .3, d: 800, size: .06, kind: 'glow', c: Scene.REALMS[s.floor - 1].fire, wave: 1 })); }
  }
  /* brilho: as partes claras da cena vazam luz em volta */
  const glowC = Scene.make(4, 4), glowG = glowC.getContext('2d');
  function bloom() {
    const w = vw >> 3, hh = vh >> 3; if (glowC.width !== w || glowC.height !== hh) { glowC.width = w; glowC.height = hh; }
    glowG.globalCompositeOperation = 'copy'; glowG.drawImage(cv, 0, 0, w, hh); glowG.globalCompositeOperation = 'multiply'; glowG.drawImage(glowC, 0, 0); glowG.drawImage(glowC, 0, 0);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .55; g.drawImage(glowC, 0, 0, vw, vh); g.restore();
  }
  const zonePath = (z, grow) => { g.beginPath(); if (z.len) { g.rotate(Math.atan2(z.dy, z.dx)); g.rect(.2, -z.r, z.len * grow, 2 * z.r); } else g.arc(0, 0, z.r * grow, 0, 7); };

  function frame(now) {
    requestAnimationFrame(frame);
    const raw = now - prev, dt = Math.min(100, raw); prev = now;
    if (!s) { const c = $('#land'); if (c.width > 1 && scrollY < c.clientHeight && !(calm && c.dataset.done === c.width + '')) { Scene.landscape(c, calm ? 9000 : now, innerWidth > 860); c.dataset.done = c.width; } return; }
    if (!vw || $('#game').hidden) return;
    /* aparelho lento: reduz a resolução do desenho até ficar fluido */
    if (raw < 250) slow = slow * .96 + raw * .04;
    if (slow > 25 && quality > .45 && ++ticks > 40) { quality = Math.max(.45, quality * (slow > 40 ? .65 : .82)); ticks = 0; slow = 16; resize(); }
    const turnNow = turned(); $('#turn').hidden = !turnNow;
    if (!panel && !s.pending && !s.over && !turnNow && !FX.frozen(dt)) { acc += dt; let n = 0; while (acc >= STEP) { acc -= STEP; if (++n > 4) { acc = 0; break; } if (!advance()) { acc = 0; break; } } if (!s) return; hud(); if (now - savedAt > 4000) save(); }
    if (toastAt && now > toastAt) { $('#toast').hidden = true; toastAt = 0; }
    const al = panel || s.pending || s.over ? 1 : acc / STEP;

    const h = s.hero, L = Scene.REALMS[s.floor - 1], set = Scene.tiles(s.floor, R), hp = pos(0, h, al, dt), fresh = !cam;
    if (++frames % 3 === 0) { orb('hporb', h.hp / h.max, '#d8261a', '#4a0606', now); orb('enorb', 1 - h.cd[0] / h.cdMax[0], '#2f7fd8', '#081c4a', now); }
    const cx = px(hp.x, hp.y) - vw / 2, cy = py(hp.x, hp.y) - R * .5 - (vh - inset) / 2;
    if (!cam) cam = { x: cx, y: cy };
    const k = calm ? 1 : 1 - Math.exp(-dt / 130); cam.x += (cx - cam.x) * k; cam.y += (cy - cam.y) * k; shake = Math.max(0, shake - dt / 25);
    const ox = -cam.x + (Math.random() - .5) * shake * scale, oy = -cam.y + (Math.random() - .5) * shake * scale;
    const world = () => g.setTransform(1, 0, 0, 1, Math.round(ox), Math.round(oy)), screen0 = () => g.setTransform(1, 0, 0, 1, 0, 0);
    const on = (x, y) => { const X = px(x, y) + ox, Y = py(x, y) + oy; return X > -R * 1.5 && X < vw + R * 1.5 && Y > -R && Y < vh + R * 2.2; };
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true;
    Object.assign(view, { R, quality, x0: -ox - R * 2, x1: -ox + vw + R * 2, y0: -oy - R * 2, y1: -oy + vh + R * 3 }); FX.begin(view, now);
    screen0(); g.fillStyle = '#050406'; g.fillRect(0, 0, vw, vh); world();

    for (let i = 0; i < fogV.length; i++) {
      const v = s.vis[i] ? 0 : s.seen[i] ? .62 : 1; fogV[i] = fresh || calm ? v : fogV[i] + (v - fogV[i]) * Math.min(1, dt / 160);
      fogPx.data[i * 4] = 5; fogPx.data[i * 4 + 1] = 4; fogPx.data[i * 4 + 2] = 6; fogPx.data[i * 4 + 3] = (s.map[i] === E.WALL && s.seen[i] ? Math.min(.62, fogV[i]) : fogV[i]) * 255;
    }
    fogG.putImageData(fogPx, 0, 0);

    const cells = [];
    for (let d = 0; d < W + H - 1; d++) for (let x = Math.max(0, d - H + 1); x <= Math.min(W - 1, d); x++) if (s.seen[at(x, d - x)] && on(x, d - x)) cells.push([x, d - x]);
    for (const [x, y] of cells) if (s.map[at(x, y)] !== E.WALL) groundCell(x, y, set, now);
    g.save(); g.transform(R, R / 2, -R, R / 2, 0, -R / 2); g.drawImage(set.tone, 0, 0, W, H); g.restore();
    g.fillStyle = 'rgba(0,0,0,.42)'; /* sombra no pé das paredes */
    for (const [x, y] of cells) if (isFloor(x, y)) { const X = px(x, y), Y = py(x, y); if (!isFloor(x, y - 1)) { g.beginPath(); g.moveTo(X, Y - R / 2); g.lineTo(X + R, Y); g.lineTo(X + R * .72, Y + R * .14); g.lineTo(X - R * .28, Y - R * .36); g.fill(); } if (!isFloor(x - 1, y)) { g.beginPath(); g.moveTo(X, Y - R / 2); g.lineTo(X - R, Y); g.lineTo(X - R * .72, Y + R * .14); g.lineTo(X + R * .28, Y - R * .36); g.fill(); } }
    g.save(); g.transform(R, R / 2, -R, R / 2, 0, -R / 2); g.drawImage(fog, 0, 0); g.restore();

    FX.ground(g); auras(now, dt, hp);
    /* aviso de golpe: a mancha cresce e, quando enche, o golpe acontece */
    const warn = fill => { for (const m of s.mobs) if (m.charge && m.charge.z && (E.sees(s, m) || E.dist(m, h) < 6)) { const z = m.charge.z, p = 1 - (m.charge.t - al) / m.charge.T; onGround(z.x, z.y, () => { g.save(); zonePath(z, 1); if (fill) { g.fillStyle = 'rgba(200,30,14,.34)'; g.fill(); } else { g.strokeStyle = '#ff5030'; g.lineWidth = .06; g.stroke(); } g.restore(); if (fill) { zonePath(z, Math.max(.02, Math.min(1, p))); g.fillStyle = 'rgba(255,60,24,.55)'; g.fill(); } }); } };
    warn(true);
    if (walk && !walk.mob && !pointer) onGround(walk.x, walk.y, () => { g.strokeStyle = '#d8c9a0'; g.lineWidth = .05; g.beginPath(); g.arc(0, 0, .22, 0, 7); g.stroke(); });
    onGround(hp.x, hp.y, () => { g.strokeStyle = 'rgba(236,214,160,.5)'; g.lineWidth = .045; g.beginPath(); g.arc(0, 0, .4, 0, 7); g.stroke(); });

    /* tudo que fica de pé, do fundo para a frente */
    const rows = Array.from({ length: W + H + 2 }, () => []), put = (x, y, fn) => rows[Math.max(0, Math.min(W + H, Math.floor(x + y + .5)))].push([x + y, fn]);
    const all = s.mobs.filter(m => E.sees(s, m) || m.kind === 'espectro' && E.dist(m, h) < 3).map(m => ({ m, id: m.id, p: pos(m.id, m, al, dt) })); all.push({ m: null, id: 0, p: hp });
    const pals = s.allies.map(a => ({ a, p: pos(a.id, a, al, dt) }));
    FX.standing(put, g);
    for (const o of s.items) if (s.seen[at(o.x, o.y)]) put(o.x, o.y - .1, () => {
      const X = px(o.x, o.y), Y = py(o.x, o.y), rar = o.g ? o.g.rar : 0, c = o.g && colorOf(o.g), art = o.g ? o.g.w || o.g.slot : o.kind;
      g.globalAlpha = s.vis[at(o.x, o.y)] ? 1 : .4; oval('rgba(0,0,0,.45)', X, Y + R * .06, .34, .15);
      if (rar) { const z = R * (1.6 + rar * .7); g.save(); g.globalCompositeOperation = 'lighter'; const l = g.createLinearGradient(0, Y - z, 0, Y); l.addColorStop(0, c + '00'); l.addColorStop(1, c + 'aa'); g.fillStyle = l; g.fillRect(X - R * .09, Y - z, R * .18, z); g.drawImage(halo(c), X - R * .7, Y - R * .4, R * 1.4, R * .8); g.restore(); }
      draw(art, o.x, o.y, o.g && o.g.w ? .62 : .5, { up: calm ? 0 : .04 + .04 * Math.sin(now / 400 + o.x), lean: o.g && o.g.w ? .5 : 0 }); g.globalAlpha = 1;
    });
    for (const q of s.graves) if (s.vis[at(q.x, q.y)]) put(q.x, q.y, () => { g.globalAlpha = .4; draw('draugr', q.x, q.y, .5); g.globalAlpha = 1; });
    for (const { a, p } of pals) put(p.x, p.y, () => { oval('rgba(30,140,80,.45)', px(p.x, p.y), py(p.x, p.y) + R * .06, .42, .2); g.globalAlpha = a.t < 45 ? .4 : .86; const o = { f: p.f, walk: calm ? 0 : Math.sin(p.w * 1.5) * p.m }; draw('draugr', p.x + p.lx, p.y + p.ly, .85, o); g.globalAlpha = .35; draw('draugr', p.x + p.lx, p.y + p.ly, .85, Object.assign({ white: '#3dff8a' }, o)); g.globalAlpha = 1; });
    for (const { m, id, p } of all) put(p.x, p.y, () => {
      const boss = m && E.MOBS[m.kind].boss, hit = now - (flash.get(id) || -1e9), size = boss ? 1.75 : 1, ghost = m && m.kind === 'espectro', beast = m && /lobo|corvo/.test(m.kind);
      const face = m && m.awake ? Math.sign(px(hp.x, hp.y) - px(p.x, p.y)) || 1 : p.f, wave = calm ? 0 : Math.sin(p.w * (boss ? .8 : 1.5));
      const breath = calm ? 0 : Math.sin(now / 420 + id * 2) * (m && !m.awake ? .006 : .012) * (1 - p.m), x = p.x + p.lx, y = p.y + p.ly;
      oval('rgba(0,0,0,.55)', px(x, y), py(x, y) + R * .06, .5 * size, .23 * size);
      if (!m && s.over && !s.won) { g.globalAlpha = .6; draw(s.cls, p.x, p.y, .95, { lean: 1.45, weapon: h.weapon }); g.globalAlpha = 1; return; }
      const wind = m && m.charge ? Math.min(1, 1 - m.charge.t / m.charge.T) : 0;
      const o = { f: face, sq: breath - wind * .07, up: ghost && !calm ? .12 + .08 * Math.sin(now / 300) : Math.abs(wave) * p.m * (beast ? .13 : .045), lean: (m && m.kind === 'corvo' ? .1 : .045) * p.m * face + wave * .02 * p.m - wind * .1 * face, walk: ghost || beast ? 0 : wave * p.m, white: hit < 70, weapon: m ? '' : h.weapon };
      if (ghost) g.globalAlpha = .88; if (!m && h.inv > 0 && h.rush <= 0 && Math.floor(now / 60) % 2) g.globalAlpha = .65;
      const jump = m ? null : FX.body(p); if (jump) { o.up += jump.up; o.walk = 0; }
      const X0 = jump ? jump.x : x, Y0 = jump ? jump.y : y; draw(m ? m.kind : s.cls, X0, Y0, size, o);
      const tint = m ? m.stun > 6 && (m.slow || s.cls === 'v') ? ['#9fe0ff', .5] : m.slow ? ['#5fa8ff', .22] : m.burn ? [s.cls === 'n' && !s.st.fogo ? '#5dff5a' : '#ff6a1a', .2 + .08 * Math.sin(now / 80)] : null : h.fury ? ['#ff3a10', .22 + .1 * Math.sin(now / 70)] : null;
      if (tint && !o.white) { g.globalAlpha = tint[1]; draw(m ? m.kind : s.cls, X0, Y0, size, Object.assign({}, o, { white: tint[0] })); }
      if (m && m.stun > 6 && (m.slow || s.cls === 'v')) iceBlock(p.x, p.y, size); g.globalAlpha = 1;
    });
    let ci = 0;
    for (let d = 0; d < rows.length; d++) { while (ci < cells.length && cells[ci][0] + cells[ci][1] <= d) { standing(cells[ci][0], cells[ci][1], set, L, now); ci++; } rows[d].sort((a, b) => a[0] - b[0]).forEach(q => q[1]()); }

    /* luz: penumbra multiplicada por tochas, magia e lava */
    const lw = light.width, lh = light.height, q = lw / vw, flick = calm ? 1 : 1 + .04 * Math.sin(now / 95) + .03 * Math.sin(now / 41);
    lightG.globalCompositeOperation = 'source-over'; lightG.globalAlpha = 1; lightG.fillStyle = L.amb; lightG.fillRect(0, 0, lw, lh); lightG.globalCompositeOperation = 'lighter';
    const lamp = (x, y, z, color, a, up) => { const X = (px(x, y) + ox) * q, Y = (py(x, y) + oy - (up || 0) * R) * q, rx = z * R * q * 1.35, ry = rx * .72; lightG.globalAlpha = Math.max(0, Math.min(1, a)); lightG.drawImage(halo(color), X - rx, Y - ry, 2 * rx, 2 * ry); };
    lamp(hp.x, hp.y, E.vision(s) * .72 * flick, '#ffc98a', .95, .6);
    for (const [x, y] of cells) {
      const c = s.map[at(x, y)];
      if (c === E.WALL) { if (torchAt(x, y)) lamp(x + .3, y + .3, 2.7 * flick, L.fire, .85, .7); }
      else if (c === E.LAVA) lamp(x, y, 1.6, '#ff5a18', .7); else if (c === E.STAIRS) lamp(x, y, 2.6, s.locked ? '#a5201a' : '#ff6a2a', .8, .8); else if (c === E.WELL) lamp(x, y, 1.8, '#4fc8f0', .6, .3); else if (L.crystal && hash(x, y) % 17 === 0) lamp(x, y, 1.6, L.crystal, .6, .4); else if (hash(x, y) * 7 % 37 === 5 && hash(x, y) % 3 === 0) lamp(x, y, 1.3 * flick, '#ffb45a', .55, .3);
    }
    for (const o of s.items) if (o.g && o.g.rar && s.vis[at(o.x, o.y)]) lamp(o.x, o.y, 1.3, colorOf(o.g), .6, .4);
    for (const { m, p } of all) if (m) { if (m.kind === 'brasa' || m.burn) lamp(p.x, p.y, 2 * flick, '#ff7a24', .8, .6); if (m.kind === 'espectro') lamp(p.x, p.y, 1.7, '#5fb8e0', .55, .6); if (E.MOBS[m.kind].boss) lamp(p.x, p.y, 3, '#ff4a30', .5, 1); }
    for (const b of s.shots) if (b.kind === 'bola' || !b.mine) lamp(b.x, b.y, 1.7, BALL[b.kind](), .9, .8);
    for (const f of s.fields) if (f.kind === 'brasas') lamp(f.x, f.y, 2.6 * flick, '#ff7a24', .8, .3);
    FX.lamps(lamp); if (h.wall) lamp(hp.x, hp.y, 2.6, '#ffd080', .7, .6); if (h.fury) lamp(hp.x, hp.y, 2.8 * flick, '#ff5a24', .8, .6);
    for (const { a, p } of pals) lamp(p.x, p.y, 1.6, '#4dff9a', .5, .6);
    screen0(); g.globalCompositeOperation = 'multiply'; g.drawImage(light, 0, 0, vw, vh); g.globalCompositeOperation = 'source-over'; world();

    warn(false);
    /* projéteis */
    for (const b of s.shots) {
      const p = lerp(b.id, b, al), X = px(p.x, p.y), Y = py(p.x, p.y) - R * .85, c = BALL[b.kind](), dx = px(b.vx, b.vy), dy = py(b.vx, b.vy), n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
      if (b.kind === 'bola' || b.kind === 'veneno') {
        const k = b.pct && b.pct < 80 ? .75 : 1, beat = 1 + .12 * Math.sin(now / 45 + b.id); g.save(); g.globalCompositeOperation = 'lighter';
        for (let i = 7; i >= 0; i--) { const z = R * k * (.74 - i * .075), w = Math.sin(now / 60 - i * .9 + b.id) * R * .05 * i; g.globalAlpha = .7 - i * .08; g.drawImage(FX.glow(c), X - ux * i * R * .19 - uy * w - z, Y - uy * i * R * .19 + ux * w - z, 2 * z, 2 * z); }
        g.globalAlpha = 1; g.strokeStyle = '#ffffff'; g.lineWidth = R * .035; for (let i = 0; i < 3; i++) { const a = now / 90 + i * 2.1 + b.id; g.beginPath(); g.arc(X, Y, R * k * .27 * beat, a, a + 1.2); g.stroke(); }
        const z = R * .3 * k * beat; g.drawImage(FX.glow('#ffffff'), X - z, Y - z, 2 * z, 2 * z); g.restore();
        FX.many(1, () => ({ x: p.x, y: p.y, z: .85, vx: b.vx * 6 + (Math.random() - .5) * 1.6, vy: b.vy * 6 + (Math.random() - .5) * 1.6, vz: Math.random() - .3, d: 380, size: .13, grow: -.6, kind: 'glow', c }));
      } else if (b.kind === 'faca') { g.save(); g.translate(X, Y); g.rotate(now / 28 + b.id); g.fillStyle = '#e8eef4'; g.strokeStyle = '#0c0a12'; g.lineWidth = R * .02; g.beginPath(); g.moveTo(-R * .34, 0); g.lineTo(-R * .02, -R * .07); g.lineTo(R * .04, R * .07); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#5b2a1a'; g.fillRect(R * .02, -R * .035, R * .16, R * .07); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .35; g.strokeStyle = '#b8c8ff'; g.lineWidth = R * .06; g.beginPath(); g.arc(0, 0, R * .3, 0, 4.4); g.stroke(); g.restore(); }
      else {
        const hot = b.tag === 'skill', z = R * .52; g.save(); g.globalCompositeOperation = 'lighter'; const l = g.createLinearGradient(X - ux * R * 1.9, Y - uy * R * 1.9, X, Y), k = hot ? '#ffb84a' : c; l.addColorStop(0, k + '00'); l.addColorStop(1, k + (hot ? 'dd' : '88')); g.strokeStyle = l; g.lineCap = 'round'; g.lineWidth = R * (hot ? .17 : .09); g.beginPath(); g.moveTo(X - ux * R * 1.9, Y - uy * R * 1.9); g.lineTo(X, Y); g.stroke(); g.restore();
        g.save(); g.translate(X, Y); g.rotate(Math.atan2(uy, ux)); g.strokeStyle = '#8a6a44'; g.lineWidth = R * .055; g.beginPath(); g.moveTo(-z, 0); g.lineTo(z * .4, 0); g.stroke(); g.fillStyle = b.mine ? '#dfe8ec' : '#c58bff'; g.beginPath(); g.moveTo(z * .75, 0); g.lineTo(z * .35, -R * .09); g.lineTo(z * .35, R * .09); g.fill(); g.fillStyle = b.mine ? '#a83424' : '#5a3a7a'; g.beginPath(); g.moveTo(-z, 0); g.lineTo(-z * 1.2, -R * .09); g.lineTo(-z * .75, -R * .02); g.lineTo(-z * .75, R * .02); g.lineTo(-z * 1.2, R * .09); g.fill(); g.restore();
      }
    }
    for (const f of s.fields) if (f.kind === 'flechas') { g.save(); g.lineCap = 'round'; for (let i = 0; i < 12; i++) { const u = ((now / 300 + i * .37) % 1), n = Math.floor(now / 300 + i * .37), a = n * 2.4 + i * 1.7, q = f.r * Math.sqrt((n * .618 + i * .31) % 1), x = f.x + Math.cos(a) * q, y = f.y + Math.sin(a) * q, X = px(x, y), Y = py(x, y), z = u < .55 ? (1 - u / .55) * R * 7 : 0; g.globalAlpha = u < .55 ? 1 : 1 - (u - .55) / .45; if (z) { g.strokeStyle = 'rgba(255,214,130,.4)'; g.lineWidth = R * .1; g.beginPath(); g.moveTo(X, Y - z - R * 1.5); g.lineTo(X, Y - z); g.stroke(); } g.strokeStyle = '#e8dcc0'; g.lineWidth = R * .05; g.beginPath(); g.moveTo(X + R * .05, Y - z - R * .6); g.lineTo(X, Y - z); g.stroke(); g.strokeStyle = '#a83424'; g.beginPath(); g.moveTo(X + R * .05, Y - z - R * .6); g.lineTo(X + R * .04, Y - z - R * .45); g.stroke(); if (u > .55 && u < .62) FX.many(1, () => ({ x, y, z: .05, vx: Math.random() * 2 - 1, vy: Math.random() * 2 - 1, vz: 1.6, grav: 6, d: 260, size: .05, kind: 'spark', c: '#ffe0a0' })); } g.restore(); }
      else if (f.follow) for (let i = 0; i < 6; i++) { const a = now / 230 + i * 1.0472, x = hp.x + Math.cos(a) * f.r * .85, y = hp.y + Math.sin(a) * f.r * .85, X = px(x, y), Y = py(x, y) - R * .55, z = R * .55; g.save(); g.globalCompositeOperation = 'lighter'; for (let k = 4; k >= 0; k--) { const q = a - k * .13, u = hp.x + Math.cos(q) * f.r * .85, v = hp.y + Math.sin(q) * f.r * .85, w = z * (.72 - k * .1); g.globalAlpha = .8 - k * .16; g.drawImage(FX.fire(Math.min(2, k)), px(u, v) - w, py(u, v) - R * .55 - w, 2 * w, 2 * w); } g.restore(); if (Math.random() < .12) FX.flames(x, y, .1, 1, 1, .6); }
      else if (!calm && Math.random() < .7) FX.flames(f.x, f.y, f.r, 2);
    for (const { m, p } of all) {
      const X = px(p.x, p.y), Y = py(p.x, p.y);
      if (!m) { if (h.wall) shieldFx(X, Y, now, h.wall); continue; }
      const boss = E.MOBS[m.kind].boss; if (m.stun || m.slow) { if (m.slow) oval('rgba(110,170,255,.25)', X, Y, .55, .27); else for (let i = 0; i < 3; i++) { const q = now / 260 + i * 2.1, z = R * .13; g.save(); g.globalCompositeOperation = 'lighter'; g.drawImage(FX.glow('#ffd970'), X + Math.cos(q) * R * .42 - z, Y - R * (boss ? 3.6 : 2.15) + Math.sin(q) * R * .13 - z, 2 * z, 2 * z); g.restore(); } }
      if (m.hp < m.max && !boss) { const w = R * 1.1, y = Y - R * (m.kind === 'lobo' || m.kind === 'corvo' ? 1.75 : 2.5); g.fillStyle = '#050304'; g.fillRect(X - w / 2 - 1, y - 1, w + 2, R * .13 + 2); g.fillStyle = '#c42418'; g.fillRect(X - w / 2, y, w * Math.max(0, m.hp / m.max), R * .13); }
    }
    for (const o of s.items) if (o.g && s.vis[at(o.x, o.y)]) label(px(o.x, o.y), py(o.x, o.y) - R * .95, o.g.name, colorOf(o.g));

    fx = fx.filter(e => now - e.at < e.d); g.textAlign = 'center'; g.lineCap = 'round';
    for (const e of fx) {
      if (now < e.at) continue;
      const v = (now - e.at) / e.d, X = px(e.x, e.y), Y = py(e.x, e.y); g.globalAlpha = 1 - v * v;
      if (e.k === 'text') { g.font = '800 ' + Math.round(R * .5 * e.size) + 'px "Alegreya Sans",sans-serif'; g.lineWidth = R / 8; g.lineJoin = 'round'; g.strokeStyle = '#050304'; g.fillStyle = e.c; const y = Y - R * (1.9 + (calm ? 0 : v * .8)); g.strokeText(e.t, X, y); g.fillText(e.t, X, y); }
      else if (e.k === 'ghost') { g.globalAlpha *= .35; draw(s.cls, e.x, e.y, 1, { weapon: h.weapon, f: e.f || hp.f, white: h.fury ? '#ff4a1a' : { v: '#6fc8ff', a: '#9a6aff', n: '#4dff9a' }[s.cls] || '#ffd9a0' }); }
      g.globalAlpha = 1;
    }
    FX.air(g, dt);
    if (quality > .8 && !calm) bloom();

    screen0();
    const cold = Math.min(1, s.ft / E.coldLimit(s));
    if (!calm) { /* a neve engrossa conforme o frio chega */
      const kind = cold > .85 ? 'snow' : L.air, up = kind === 'ember' || kind === 'spark', n = Math.round(motes.length * quality * (kind === 'snow' ? .35 + .65 * cold : kind ? .4 : 0)); g.fillStyle = up ? L.fire : '#d9e2e8';
      for (let i = 0; i < n; i++) { const m = motes[i], v = m[2], y = ((m[1] + now * v * (up ? -.00004 : .00005 + cold * .0001)) % 1 + 1) % 1, x = ((m[0] - now * v * .00007 * cold + Math.sin(now / 900 + i) * .01) % 1 + 1) % 1; g.globalAlpha = up ? .4 + .4 * Math.sin(now / 300 + i) : .55; const z = v * 2.2 * scale; g.fillRect(x * vw, y * vh, z, z); }
      g.globalAlpha = 1;
    }
    FX.screen(g, vw, vh);
    const frost = Math.max(0, cold - .8) * 2.4, hurt = h.hp * 3 < h.max ? .4 : 0, edge = (col, a) => { const v = g.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * .4, vw / 2, vh / 2, Math.hypot(vw, vh) * .54); v.addColorStop(0, `rgba(${col},0)`); v.addColorStop(1, `rgba(${col},${a})`); g.fillStyle = v; g.fillRect(0, 0, vw, vh); };
    if (frost) edge('170,205,230', frost); if (hurt) edge('150,10,6', hurt);
    if (banner > 0) {
      if (!panel && !s.pending) banner -= dt;
      const Q = E.REALMS[s.floor - 1], z = Math.min(vw / 7, 70 * scale, vh / 8.5), y = vh * (vw > vh * 1.7 ? .12 : .14); g.globalAlpha = Math.min(1, Math.max(0, banner) / 500); const b = g.createLinearGradient(0, 0, vw, 0); b.addColorStop(0, 'rgba(5,3,4,0)'); b.addColorStop(.3, 'rgba(5,3,4,.8)'); b.addColorStop(.7, 'rgba(5,3,4,.8)'); b.addColorStop(1, 'rgba(5,3,4,0)'); g.fillStyle = b; g.fillRect(0, y, vw, z * 1.9);
      g.fillStyle = '#e2563a'; g.textAlign = 'center'; g.font = '700 ' + Math.round(z) + 'px "Grenze Gotisch",Palatino,serif'; g.fillText(Q.name, vw / 2, y + z); g.fillStyle = '#e8dcc6'; g.font = '500 ' + Math.round(Math.min(18 * scale, vw / 22)) + 'px "Alegreya Sans",sans-serif'; g.fillText(Q.note, vw / 2, y + z * 1.6); g.globalAlpha = 1;
    }
    if (pose.size > 200) for (const id of pose.keys()) if (id && !s.mobs.some(m => m.id === id) && !s.allies.some(a => a.id === id)) pose.delete(id);
  }
  requestAnimationFrame(frame);
  drawSaved(); loadRank();
})();
