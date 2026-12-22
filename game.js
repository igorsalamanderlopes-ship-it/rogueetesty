(function () {
  'use strict';
  const E = window.Engine, { A, W, H, at } = E;
  const $ = q => document.querySelector(q);
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const big = (id, weapon) => { const c = Scene.make(192, 192); const q = c.getContext('2d'); if (E.WEAPONS[id]) { q.translate(96, 96); q.rotate(.7); q.scale(1.35, 1.35); q.translate(-96, -92); } q.drawImage(Art.sprite(id, 192, weapon), 0, 0); c.setAttribute('aria-hidden', 'true'); return c; };
  const fmt = n => Number(n).toLocaleString('pt-BR');

  let s = null, hero = '', ranking = null;

  /* ---------- abertura ---------- */
  Object.entries(E.CLASSES).forEach(([id, c], i) => {
    const l = el('label', null, 'cls'), r = document.createElement('input');
    r.type = 'radio'; r.name = 'cls'; r.value = id; r.checked = i === 0;
    l.append(r, big(id, c.weapon), el('strong', c.name), el('small', c.skill + ': ' + c.desc));
    $('#classes').append(l);
  });

  function drawRank() {
    const list = ranking || [];
    $('#rank').replaceChildren(...Array.from({ length: 5 }, (_, i) => {
      const r = list[i], li = el('li'), info = el('div');
      li.append(el('span', i + 1, 'pos'));
      if (!r) { li.append(el('span'), el('span', 'Vaga livre', 'empty'), el('span')); return li; }
      const known = Object.prototype.hasOwnProperty.call(E.CLASSES, r.cls) ? r.cls : 'b';
      const realm = E.REALMS[r.floor - 1];
      info.append(el('strong', r.name), el('small', '@' + r.user + ', ' + E.CLASSES[known].name + '. ' + (r.won ? 'Venceu Fenrir' : 'Caiu em ' + (realm ? realm.name : '?') + ' (' + r.cause + ')') + ' em ' + fmt(r.turns) + ' turnos'));
      li.append(big(known, E.CLASSES[known].weapon), info, el('span', fmt(r.score), 'pts'));
      return li;
    }));
  }
  async function loadRank() {
    const msg = $('#rankmsg');
    drawRank();
    if (!Ranking.repo()) { msg.textContent = 'O ranking aparece aqui quando o jogo estiver publicado no GitHub Pages.'; return; }
    msg.textContent = 'Carregando o ranking...';
    try { ranking = await Ranking.load(); msg.textContent = ''; }
    catch (e) { msg.textContent = 'Não foi possível ler o ranking no GitHub agora. Recarregue a página para tentar de novo.'; }
    drawRank();
  }

  try { $('#name').value = localStorage.getItem('fimbulvetr-nome') || ''; } catch (e) { /* sem armazenamento */ }
  $('#start').addEventListener('submit', ev => {
    ev.preventDefault();
    hero = $('#name').value.trim();
    if (!hero) return;
    try { localStorage.setItem('fimbulvetr-nome', hero); } catch (e) { /* sem armazenamento */ }
    begin(new FormData(ev.target).get('cls'));
  });

  function begin(cls) {
    s = E.newGame(crypto.getRandomValues(new Uint32Array(1))[0], cls);
    $('#title').hidden = true; $('#game').hidden = false; $('#modal').hidden = true;
    pos.clear(); fx = []; flash.clear(); cam = null; banner = 1600; walk = null; aim(false); bag = false; lastAct = performance.now(); live = $('#live').checked;
    document.activeElement.blur();
    resize(); hud();
  }
  function home() {
    s = null; $('#game').hidden = true; $('#title').hidden = false;
    scrollTo(0, 0); loadRank();
  }

  /* ---------- ações ---------- */
  function play(a) {
    if (!s || s.over) return;
    const floor = s.floor;
    if (bag || !E.step(s, a)) return;
    lastAct = performance.now() + (s.ev.some(e => e.t === 'wake') ? 500 : 0);
    if (s.floor !== floor) { pos.clear(); fx = []; banner = 1600; cam = null; walk = null; finger = null; }
    effects(); hud();
    if (s.over) setTimeout(() => s && s.over && ending(), calm ? 0 : 650);
    else if (s.pending) choice();
    else $('#modal').hidden = true;
  }

  const KEYS = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3, Space: 4, KeyQ: 5, KeyE: 6, KeyI: 'bag', Escape: 'bag', Digit1: 7, Digit2: 8, Digit3: 9, Numpad1: 7, Numpad2: 8, Numpad3: 9 };
  let last = 0, aiming = false, walk = null, bag = false, live = true, lastAct = 0;
  function aim(on) { aiming = on && !!s && !s.hero.dash; $('#dash').classList.toggle('aim', aiming); }
  function move(d) { walk = null; const dash = aiming; aim(false); play(dash ? A.DASH + d : d); }
  function press(a) {
    if (a === 'bag') return toggleBag();
    if (a === 'dash') return aim(!aiming);
    if (+a < 4) move(+a); else { walk = null; play(+a); }
  }
  addEventListener('keydown', e => {
    if (!s || s.over || e.ctrlKey || e.metaKey || e.altKey || !(e.code in KEYS)) return;
    const a = KEYS[e.code];
    if (a === 'bag' ? e.repeat || (e.code === 'Escape' && !bag) : bag) return;
    if (s.pending && e.code === 'Space') return;
    e.preventDefault();
    const now = performance.now();
    if (e.repeat && now - last < 110) return;
    last = now;
    if (e.shiftKey && a < 4) { if (e.repeat) return; aim(true); }
    press(a);
  });

  /* botões: segurar uma direção repete o passo */
  let hold = 0;
  const release = () => { clearInterval(hold); hold = 0; finger = null; };
  $('#pad').addEventListener('pointerdown', e => {
    const b = e.target.closest('button');
    if (!b || e.button) return;
    e.preventDefault(); release();
    const a = b.dataset.a;
    press(a);
    if (+a < 4) { let n = 0; hold = setInterval(() => { if (!s || s.pending || s.over) return release(); if (threat() && ++n % 2) return; move(+a); }, 130); }
  });
  $('#pad').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !e.detail) press(b.dataset.a); }); /* teclado e leitores de tela */
  ['pointerup', 'pointercancel', 'blur'].forEach(n => addEventListener(n, release));
  $('#game').addEventListener('contextmenu', e => e.preventDefault());

  /* toque no mapa: anda até a casa, segurar segue o dedo, tocar num inimigo ataca até ele cair */
  const threat = () => s.mobs.some(m => m.awake && s.vis[at(m.x, m.y)]);
  let finger = null;
  function toward(goal) {
    const h = s.hero, map = s.map.map((c, i) => i !== goal && (!s.seen[i] || c === E.LAVA) ? E.WALL : c);
    if (goal < 0 || map[goal] === E.WALL || !s.seen[goal]) return -1;
    let d = E.distances(map, goal);
    /* sem caminho conhecido: supõe que o escuro é passagem */
    if (d[at(h.x, h.y)] < 0) d = E.distances(map.map((c, i) => !s.seen[i] && i % W && i % W < W - 1 && i >= W && i < W * (H - 1) ? E.FLOOR : c), goal);
    let best = -1, v = 1e9;
    for (let k = 0; k < 4; k++) {
      const i = at(h.x + E.DX[k], h.y + E.DY[k]), m = E.mobAt(s, h.x + E.DX[k], h.y + E.DY[k]);
      if (d[i] >= 0 && d[i] < v && E.walk(s, h.x + E.DX[k], h.y + E.DY[k]) && (!m || i === goal)) { v = d[i]; best = k; }
    }
    return best;
  }
  const cv = $('#cv'), g = cv.getContext('2d');
  /* ponto da tela para casa do mapa */
  function cellAt(p) {
    const r = cv.getBoundingClientRect(), X = ((p.x - r.left) * scale + cam.x) / R, Y = ((p.y - r.top) * scale + cam.y) / R * 2;
    return [Math.round((X + Y) / 2), Math.round((Y - X) / 2)];
  }
  function mobUnder(p) {
    const r = cv.getBoundingClientRect(), X = (p.x - r.left) * scale + cam.x, Y = (p.y - r.top) * scale + cam.y;
    return s.mobs.filter(m => s.vis[at(m.x, m.y)]).sort((a, b) => b.x + b.y - a.x - a.y).find(m => {
      const k = E.MOBS[m.kind].boss ? 1.75 : 1, dx = X - (m.x - m.y) * R, dy = Y - (m.x + m.y) * R / 2;
      return Math.abs(dx) < R * .72 * k && dy < R * .4 && dy > -R * 2.1 * k;
    });
  }
  function step2(x, y) { const ax = x - s.hero.x, ay = y - s.hero.y; return Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? A.RIGHT : A.LEFT) : (ay > 0 ? A.DOWN : A.UP); }
  cv.addEventListener('pointerdown', e => {
    if (!s || !cam || e.button || s.pending || s.over) return;
    const p = { x: e.clientX, y: e.clientY }, m = mobUnder(p), [x, y] = m ? [m.x, m.y] : cellAt(p);
    if (aiming) return x === s.hero.x && y === s.hero.y ? aim(false) : move(step2(x, y));
    if (!m && x === s.hero.x && y === s.hero.y) return play(A.WAIT);
    finger = p; walk = { mob: m ? m.id : 0, x, y, at: 0, calm: !threat() };
  });
  cv.addEventListener('pointermove', e => { if (finger) finger = { x: e.clientX, y: e.clientY }; });
  function autoWalk(now) {
    if (s.over || s.pending || bag) { walk = null; return; }
    if (walk && now >= walk.at) {
      const w = walk, h = s.hero;
      if (w.mob) { const m = s.mobs.find(o => o.id === w.mob); if (!m || !s.vis[at(m.x, m.y)]) { walk = null; return; } w.x = m.x; w.y = m.y; }
      else if (finger) [w.x, w.y] = cellAt(finger);
      if (w.x === h.x && w.y === h.y) { if (!finger) walk = null; return; }
      const inMap = w.x >= 0 && w.y >= 0 && w.x < W && w.y < H;
      let d = toward(inMap ? at(w.x, w.y) : -1);
      if (d < 0 && finger) d = step2(w.x, w.y); /* dedo no escuro: segue a direção */
      if (d < 0) { walk = null; return; }
      play(d);
      if (walk !== w) return;
      w.at = now + (threat() ? 230 : 115);
      const risk = s.mobs.some(m => m.charge && m.charge.tiles.includes(at(h.x, h.y)));
      if (!finger && (risk || (w.calm && !w.mob && threat()))) walk = null;
      return;
    }
    if (live && !walk && now - lastAct > 800 && threat()) play(A.WAIT);
  }

  /* ---------- painel ---------- */
  const RAR = ['#d8d0c0', '#7f9dff', '#ffd84a', '#ff8a2a'];
  const baseText = o => o.w ? E.WEAPONS[o.w].name + ', +' + o.pow + ' de ataque. ' + E.WEAPONS[o.w].desc : o.slot === 'armor' ? 'Armadura, +' + o.pow + ' de defesa' : 'Amuleto';
  function gearCard(o, slot, head) {
    const c = el('div', null, 'gear'), art = o ? o.w || o.slot : slot === 'weapon' ? s.hero.weapon : slot;
    c.append(el('small', head), big(art));
    if (!o) c.append(el('strong', slot === 'weapon' ? E.WEAPONS[s.hero.weapon].name + ' simples' : 'Vazio'), el('p', slot === 'weapon' ? E.WEAPONS[s.hero.weapon].desc : 'Nada equipado'));
    else {
      const n = el('strong', o.name); n.style.color = RAR[o.rar];
      c.append(n, el('em', E.RARITY[o.rar]), el('p', baseText(o)));
      Object.entries(o.aff).forEach(([k, v]) => c.append(el('p', E.AFFIX[k].text(v), 'aff')));
    }
    return c;
  }
  function toggleBag() {
    if (!s || s.over || s.pending) return;
    bag = !bag; walk = null;
    if (!bag) { $('#modal').hidden = true; lastAct = performance.now(); return; }
    const h = s.hero, box = $('#box'), t = el('h2', 'Equipamento'), row = el('div', null, 'gears'), st = el('dl', null, 'stats'), ru = el('ul', null, 'runelist');
    t.id = 'mt';
    Object.entries(E.SLOTS).forEach(([k, n]) => row.append(gearCard(h.gear[k], k, n)));
    [['Ataque', E.heroAtk(s)], ['Defesa', E.heroDef(s)], ['Crítico', 5 + 12 * (h.runes.sowilo || 0) + (h.weapon === 'espada' ? 15 : 0) + E.bonus(s, 'crit') + '%'], ['Esquiva', Math.min(45, 8 * (h.runes.algiz || 0) + E.bonus(s, 'dodge')) + '%']].forEach(([k, v]) => { const d = el('div'); d.append(el('dt', k), el('dd', v)); st.append(d); });
    ru.innerHTML = Object.entries(h.runes).map(([k, n]) => `<li>${Art.runeSvg(k)}<span><b>${E.RUNES[k].name}${n > 1 ? ' x' + n : ''}</b> ${E.RUNES[k].desc}</span></li>`).join('') || '<li>Nenhuma runa gravada ainda.</li>';
    const ok = el('button', 'Voltar ao jogo', 'main'); ok.onclick = toggleBag;
    box.replaceChildren(t, st, row, ru, ok); box.scrollTop = 0;
    $('#modal').hidden = false; ok.focus({ preventScroll: true });
  }
  function bar(q, v, max, text, low) {
    const b = $('.' + q);
    b.firstElementChild.style.width = Math.max(0, Math.min(100, v / max * 100)) + '%';
    b.lastElementChild.textContent = text; b.classList.toggle('low', !!low);
  }
  const SKILL_RUNE = { b: 'tiwaz', s: 'algiz', v: 'sowilo' };
  function hud() {
    const h = s.hero, left = E.coldLimit(s) - s.ft, c = E.CLASSES[s.cls];
    $('#hp').textContent = h.hp + '/' + h.max; $('#en').textContent = h.wall ? 'ativa' : h.cd ? h.cd : 'pronta';
    bar('xp', h.xp, E.need(h.lvl), 'Nível ' + h.lvl);
    bar('cold', Math.max(0, left), E.coldLimit(s), left > 0 ? 'Frio em ' + left : 'Frio mortal', left <= 30);
    $('#points').textContent = fmt(E.score(s)) + ' pontos'; $('#silver').textContent = fmt(s.silver) + ' de prata';
    $('#log').replaceChildren(...s.msgs.slice(-3).map(m => el('p', m)));
    const slot = (q, icon, name, state, on) => { const b = $(q); b.innerHTML = icon; b.append(el('span', name), el('small', state)); b.classList.toggle('ready', !!on); };
    slot('#skill', Art.runeSvg(SKILL_RUNE[s.cls]), c.skill, h.cd ? h.cd + ' turnos' : 'pronta', !h.cd);
    slot('#dash', Art.runeSvg('raido'), 'Esquiva', h.dash ? h.dash + ' turnos' : 'pronta', !h.dash);
    slot('#potion', Art.runeSvg('laguz'), 'Poção', h.pot + ' de 4', h.pot && h.hp < h.max);
    slot('#bag', Art.runeSvg('fehu'), 'Itens', Object.values(h.gear).filter(Boolean).length + ' de 3', false);
    if (h.dash) aim(false);
    $('#realm').textContent = E.REALMS[s.floor - 1].name;
    $('#path').innerHTML = E.REALMS.map((q, i) => `<i class="${i < s.floor ? 'on' : ''}${q.boss ? ' b' : ''}"></i>`).join('');
    const b = s.mobs.find(m => E.MOBS[m.kind].boss && m.awake);
    $('#boss').hidden = !b;
    if (b) { $('#boss span').textContent = E.MOBS[b.kind].name; $('#boss b').style.width = b.hp / b.max * 100 + '%'; }
  }

  function choice() {
    const box = $('#box'), p = s.pending, h = s.hero, opts = el('div', null, 'opts');
    const add = (html, a, off) => { const b = el('button'); b.innerHTML = html; b.disabled = off; b.onclick = () => play(a); opts.append(b); };
    if (p.type === 'rune') {
      box.innerHTML = '<h2 id="mt">Grave uma runa</h2><p>O efeito vale até o fim da run e se acumula.</p>';
      p.opts.forEach((r, i) => add(Art.runeSvg(r) + `<strong>${E.RUNES[r].name}</strong>${E.RUNES[r].desc}`, 7 + i));
    } else if (p.type === 'gear') {
      const o = p.g, t = el('h2', 'Saque ' + E.RARITY[o.rar].toLowerCase()), row = el('div', null, 'gears two'); t.id = 'mt';
      row.append(gearCard(o, o.slot, 'Encontrado'), gearCard(h.gear[o.slot], o.slot, 'Em uso'));
      box.replaceChildren(t, row); opts.className = 'row picks';
      [['Usar', 7, 'main'], ['Desmanchar por ' + E.scrap(s, o) + ' de prata', 8, 'plain'], ['Deixar', 9, 'plain']].forEach(([n, a, k]) => { const b = el('button', n, k); b.onclick = () => play(a); opts.append(b); });
    } else {
      const c = Math.ceil(h.max * 3 / 10), w = E.wellCost(s);
      box.innerHTML = '<h2 id="mt">Poço de Mímir</h2><p>Odin deu um olho por um gole. O que você oferece?</p>';
      add(`<strong>Sangue</strong>Perde ${c} de vida e ganha uma runa`, 7, h.hp <= c);
      add(`<strong>Prata</strong>Paga ${w} e recupera toda a vida`, 8, s.silver < w);
      add('<strong>Nada</strong>Segue caminho. O poço continua aqui', 9);
    }
    box.append(opts);
    $('#modal').hidden = false;
  }

  function ending() {
    const box = $('#box'), pts = E.score(s);
    const run = { v: E.VERSION, name: hero, cls: s.cls, seed: s.seed, log: E.encode(s.log) };
    box.replaceChildren();
    const t = el('h2', s.won ? 'O inverno acabou' : 'A run terminou'); t.id = 'mt';
    const wrap = el('div', null, 'end'), info = el('div'), dl = el('dl');
    [['Fim', s.won ? s.cause : s.cause + ', em ' + E.REALMS[s.floor - 1].name], ['Turnos', fmt(s.turn)], ['Vencidos', s.kills]].forEach(([k, v]) => dl.append(el('dt', k), el('dd', v)));
    info.append(el('div', fmt(pts), 'big'), el('div', 'pontos de ' + hero), dl);
    wrap.append(big(s.cls, s.hero.weapon), info);
    const msg = el('p'), row = el('div', null, 'row');
    const cut = ranking && ranking.length >= 5 ? ranking[4].score : -1;
    if (!Ranking.repo()) msg.textContent = 'Para registrar runs no ranking, o jogo precisa estar publicado no GitHub Pages.';
    else if (pts <= cut) msg.textContent = 'Faltaram ' + fmt(cut - pts + 1) + ' pontos para entrar nas 5 melhores.';
    else {
      msg.textContent = 'O GitHub vai abrir com a run preenchida. Confirme o envio, e o ranking atualiza em cerca de um minuto.';
      const a = el('a', 'Registrar no GitHub', 'main'); a.href = Ranking.submitUrl(run); a.target = '_blank'; a.rel = 'noopener';
      row.append(a);
    }
    const again = el('button', 'Nova run', row.children.length ? 'plain' : 'main'), back = el('button', 'Ver ranking', 'plain');
    again.onclick = () => begin(s.cls); back.onclick = home;
    row.append(again, back);
    box.append(t, wrap, msg, row);
    $('#modal').hidden = false;
    row.firstElementChild.focus();
  }

  /* ---------- desenho ---------- */
  let dpr = 1, scale = 1, quality = 1, slow = 0, R = 40, vw = 0, vh = 0, inset = 0, cam = null, fx = [], sparks = [], banner = 0, shake = 0, prev = 0;
  const pos = new Map(), flash = new Map(), motes = Array.from({ length: 90 }, () => [Math.random(), Math.random(), .4 + Math.random()]);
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
    dpr = Math.min(2, devicePixelRatio || 1); scale = Math.max(.75, dpr * quality);
    const land = $('#land'), k = land.getBoundingClientRect();
    if (k.width) { land.width = Math.round(k.width * Math.min(1.5, dpr)); land.height = Math.round(k.height * Math.min(1.5, dpr)); }
    const r = $('#stage').getBoundingClientRect();
    if (!r.width) return;
    vw = cv.width = Math.round(r.width * scale); vh = cv.height = Math.round(r.height * scale);
    R = Math.round(Math.max(27, Math.min(47, Math.min(r.width / 12, r.height / 9.5))) * scale / 2) * 2;
    /* onde os controles ficam sobre o mapa, a câmera desconta o espaço deles */
    inset = getComputedStyle($('#hud')).position === 'absolute' ? Math.min(110, r.height * .16) * scale : 0;
    light = Scene.make(vw / 8, vh / 8); lightG = light.getContext('2d'); cam = null;
  }
  const ro = new ResizeObserver(resize);
  ro.observe($('#stage')); ro.observe($('#land'));

  function burst(x, y, color, n, v) {
    if (calm) return;
    for (let i = 0; i < n; i++) { const a = Math.random() * 7, k = v * (.3 + Math.random()); sparks.push({ x: x + .5, y: y + .5, vx: Math.cos(a) * k, vy: Math.sin(a) * k - v * .4, life: 1, c: color, z: .04 + Math.random() * .06 }); }
  }
  function effects() {
    const h = s.hero, now = performance.now();
    const text = (x, y, t, c, size) => fx.push({ k: 'text', x, y, t, c, size: size || 1, at: now, d: 750 });
    for (const e of s.ev) {
      if (e.t === 'hit') {
        flash.set(e.id, now); burst(e.x, e.y, { bolt: '#a9f0ff', burn: '#ff9a4d' }[e.tag] || '#ffe2b0', e.tag === 'crit' ? 14 : 6, 3);
        text(e.x, e.y, e.v, { crit: '#ffd75e', burn: '#ff9a4d', bolt: '#a9e6f5', side: '#ffe2b0' }[e.tag] || '#fff', e.tag === 'crit' ? 1.5 : 1);
      }
      if (e.t === 'hurt') { flash.set(0, now); text(h.x, h.y, '-' + e.v, '#ff7a66', 1.2); shake = calm ? 0 : Math.min(10, 3 + e.v / 2); }
      if (e.t === 'heal') { text(h.x, h.y, '+' + e.v, '#b6ea8c'); if (e.v > 4) burst(h.x, h.y, '#b6ea8c', 12, 2); }
      if (e.t === 'dodge') text(h.x, h.y, 'esquivou', '#fff', .8);
      if (e.t === 'block') text(h.x, h.y, 'bloqueou', '#a9dbe6', .8);
      if (e.t === 'level') { text(h.x, h.y - .4, 'nível ' + h.lvl, '#ffd75e', 1.2); fx.push({ k: 'pillar', x: h.x, y: h.y, at: now, d: 700 }); }
      if (e.t === 'loot') { burst(e.x, e.y, RAR[e.rar], 8 + e.rar * 8, 3); if (e.rar === 3) fx.push({ k: 'pillar', x: e.x, y: e.y, at: now, d: 1200 }); }
      if (e.t === 'item') burst(h.x, h.y, '#ffe7a8', 8, 2);
      if (e.t === 'die') { fx.push({ k: 'die', x: e.x, y: e.y, id: e.kind, at: now, d: 420 }); burst(e.x, e.y, e.kind === 'brasa' ? '#ff8a30' : '#cfe6f2', E.MOBS[e.kind].boss ? 60 : 16, 4); }
      if (e.t === 'bolt') fx.push({ k: 'line', x: h.x, y: h.y, x2: e.x, y2: e.y, c: '#c9f2ff', jag: 1, at: now, d: 280 });
      if (e.t === 'arrow') fx.push({ k: 'line', x: e.x, y: e.y, x2: h.x, y2: h.y, c: '#f3e9d4', at: now, d: 180 });
      if (e.t === 'slam') { fx.push({ k: 'tiles', tiles: e.tiles, c: e.fire ? '#ff8a30' : '#fff', at: now, d: 320 }); if (!calm) shake = Math.max(shake, 4); for (const i of e.tiles) if (s.vis[i]) burst(i % W, i / W | 0, e.fire ? '#ff8a30' : '#cfc6b1', 5, 3); }
      if (e.t === 'fury') fx.push({ k: 'ring', x: h.x, y: h.y, at: now, d: 340 });
      if (e.t === 'dash') for (let i = 0; i < 4; i++) fx.push({ k: 'ghost', x: e.x + (h.x - e.x) * i / 4, y: e.y + (h.y - e.y) * i / 4, at: now + i * 25, d: 260 });
      if (e.t === 'swing') fx.push({ k: 'swing', w: e.w, x: h.x, y: h.y, a: Math.atan2(e.dy, e.dx), at: now, d: 200 });
      if (e.t === 'swing' || e.t === 'lunge') { const p = pos.get(e.t === 'swing' ? 0 : e.id); if (p) { p.x += e.dx * .45; p.y += e.dy * .45; p.f = Math.sign(e.dx - e.dy) || p.f; } }
      if (e.t === 'wake') { const m = s.mobs.find(o => o.id === e.id); if (m) text(m.x, m.y, '!', '#ff7a66', 1.4); }
    }
  }

  function slide(id, x, y, dt) {
    let p = pos.get(id);
    if (!p) pos.set(id, p = { x, y, f: 1 });
    const k = calm ? 1 : 1 - Math.exp(-dt / 42), dx = x - p.x;
    const sx = dx - (y - p.y); if (Math.abs(sx) > .3) p.f = Math.sign(sx);
    p.far = Math.hypot(dx, y - p.y);
    p.x += dx * k; p.y += (y - p.y) * k;
    return p;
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
    const w = calm ? 0 : Math.sin(t / 90) * .02 + Math.sin(t / 37) * .012;
    g.fillStyle = '#120c0b'; g.fillRect(x - z * .03, y, z * .06, z * .26); g.fillRect(x - z * .1, y - z * .01, z * .2, z * .07);
    [[color, .13, .4], ['#fff0c8', .06, .2]].forEach(([c, a, b]) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - a * z, y); g.quadraticCurveTo(x - a * z, y - b * z * .5, x + w * z, y - (b + w) * z); g.quadraticCurveTo(x + a * z, y - b * z * .5, x + a * z, y); g.quadraticCurveTo(x, y + z * .04, x - a * z, y); g.fill(); });
  }
  function groundCell(x, y, set, now) {
    const c = s.map[at(x, y)], n = hash(x, y), X = px(x, y), Y = py(x, y);
    g.drawImage(set.floor[n % 10], X - R - 1, Y - R / 2 - 1);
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
  function standing(x, y, set, L, now) {
    const i = at(x, y), c = s.map[i], n = hash(x, y), X = px(x, y), Y = py(x, y), dim = Math.min(.8, fogV[i] * 1.15);
    if (c === E.WALL) {
      const low = lowWall(x, y), img = low ? set.low[n % 4] : set.tall[n % 6], h = low ? set.LOW : set.H, a = X - R, b = Y - R / 2 - h;
      g.drawImage(img, a, b); if (dim > .02) { g.globalAlpha = dim; g.drawImage(img.dark, a, b); g.globalAlpha = 1; }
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
    if (c === E.FLOOR && L.crystal && n % 17 === 0) {
      g.lineWidth = R * .03; g.strokeStyle = '#08060c';
      [[-.24, .55], [.04, .95], [.28, .6]].forEach(([dx, k]) => { const q = X + dx * R, z = k * R; [[0, L.crystal], [1, '#0006']].forEach(([half, col]) => { g.fillStyle = col; g.beginPath(); g.moveTo(q, Y - z); g.lineTo(q + R * .13, Y - z * .65); g.lineTo(q + R * .08, Y + R * .08); g.lineTo(half ? q : q - R * .08, Y + R * .08); if (!half) g.lineTo(q - R * .13, Y - z * .65); g.closePath(); g.fill(); if (!half) g.stroke(); }); });
    }
  }
  /* laje de pedra que sela a passagem */
  function p3(X, Y, z, col) { g.fillStyle = col; g.strokeStyle = '#0a0808'; g.lineWidth = z * .05; g.beginPath(); g.moveTo(X - z * .5, Y + z * .1); g.lineTo(X - z * .44, Y - z * 1.3); g.quadraticCurveTo(X, Y - z * 1.8, X + z * .44, Y - z * 1.3); g.lineTo(X + z * .5, Y + z * .1); g.closePath(); g.fill(); g.stroke(); }

  function draw(id, x, y, k, o) {
    o = o || {};
    const size = R * 2.75 * (k || 1), img = Art.sprite(id, size, o.weapon, o.white);
    g.save(); g.translate(px(x, y), py(x, y) + R * .14 - (o.up || 0) * R);
    if (o.f === -1) g.scale(-1, 1);
    if (o.lean) g.rotate(o.lean);
    if (o.sq) g.scale(1 - o.sq * .5, 1 + o.sq);
    g.drawImage(img, -size / 2, -size * .945); g.restore();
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
    level[id] += (want - level[id]) * (calm ? 1 : .18);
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

  let ticks = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = now - prev, dt = Math.min(60, raw); prev = now;
    if (!s) { const c = $('#land'); if (c.width > 1 && scrollY < c.clientHeight && !(calm && c.dataset.done === c.width + '')) { Scene.landscape(c, calm ? 9000 : now, innerWidth > 860); c.dataset.done = c.width; } return; }
    if (!vw || $('#game').hidden) return;
    /* aparelho lento: reduz a resolução do desenho até ficar fluido */
    if (raw < 250) slow = slow * .96 + raw * .04;
    if (slow > 30 && quality > .5 && ++ticks > 60) { quality -= .2; ticks = 0; slow = 16; resize(); }
    autoWalk(now);
    const h = s.hero, L = Scene.REALMS[s.floor - 1], set = Scene.tiles(s.floor, R), hp = slide(0, h.x, h.y, dt), fresh = !cam;
    orb('hporb', h.hp / h.max, '#d8261a', '#4a0606', now); orb('enorb', h.wall ? 1 : 1 - h.cd / (E.skillCd(s) + 1), '#2f7fd8', '#081c4a', now);
    const cx = px(hp.x, hp.y) - vw / 2, cy = py(hp.x, hp.y) - R * .5 - (vh - inset) / 2;
    if (!cam) cam = { x: cx, y: cy };
    const k = calm ? 1 : 1 - Math.exp(-dt / 110);
    cam.x += (cx - cam.x) * k; cam.y += (cy - cam.y) * k; shake = Math.max(0, shake - dt / 25);
    const ox = Math.round(-cam.x + (Math.random() - .5) * shake * scale), oy = Math.round(-cam.y + (Math.random() - .5) * shake * scale);
    const world = () => g.setTransform(1, 0, 0, 1, ox, oy), screen = () => g.setTransform(1, 0, 0, 1, 0, 0);
    const on = (x, y) => { const X = px(x, y) + ox, Y = py(x, y) + oy; return X > -R * 1.5 && X < vw + R * 1.5 && Y > -R && Y < vh + R * 2.2; };
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true;
    screen(); g.fillStyle = '#050406'; g.fillRect(0, 0, vw, vh); world();

    for (let i = 0; i < fogV.length; i++) {
      const v = s.vis[i] ? 0 : s.seen[i] ? .62 : 1;
      fogV[i] = fresh || calm ? v : fogV[i] + (v - fogV[i]) * Math.min(1, dt / 110);
      fogPx.data[i * 4] = 5; fogPx.data[i * 4 + 1] = 4; fogPx.data[i * 4 + 2] = 6; fogPx.data[i * 4 + 3] = (s.map[i] === E.WALL && s.seen[i] ? Math.min(.62, fogV[i]) : fogV[i]) * 255;
    }
    fogG.putImageData(fogPx, 0, 0);

    const cells = [];
    for (let d = 0; d < W + H - 1; d++) for (let x = Math.max(0, d - H + 1); x <= Math.min(W - 1, d); x++) if (s.seen[at(x, d - x)] && on(x, d - x)) cells.push([x, d - x]);
    for (const [x, y] of cells) if (s.map[at(x, y)] !== E.WALL) groundCell(x, y, set, now);
    /* sombra no pé das paredes */
    g.fillStyle = 'rgba(0,0,0,.4)';
    for (const [x, y] of cells) if (isFloor(x, y)) { const X = px(x, y), Y = py(x, y); if (!isFloor(x, y - 1)) { g.beginPath(); g.moveTo(X, Y - R / 2); g.lineTo(X + R, Y); g.lineTo(X + R * .72, Y + R * .14); g.lineTo(X - R * .28, Y - R * .36); g.fill(); } if (!isFloor(x - 1, y)) { g.beginPath(); g.moveTo(X, Y - R / 2); g.lineTo(X - R, Y); g.lineTo(X - R * .72, Y + R * .14); g.lineTo(X + R * .28, Y - R * .36); g.fill(); } }
    /* neblina do chão com borda macia */
    g.save(); g.transform(R, R / 2, -R, R / 2, 0, -R / 2); g.drawImage(fog, 0, 0); g.restore();

    const pulse = calm ? .7 : .55 + .22 * Math.sin(now / 110), warn = fill => {
      for (const m of s.mobs) if (m.charge) for (const i of m.charge.tiles) {
        if (!s.vis[i]) continue;
        diamond(i % W, i / W | 0, .92);
        if (fill) { g.fillStyle = 'rgba(255,36,16,' + (m.charge.t > 1 ? pulse * .5 : pulse) + ')'; g.fill(); } else { g.strokeStyle = '#ff5030'; g.lineWidth = R * .05; g.stroke(); }
      }
    };
    warn(true);
    if (walk && !walk.mob && !finger) { diamond(walk.x, walk.y, .6); g.strokeStyle = '#d8c9a0'; g.lineWidth = R * .05; g.stroke(); }
    if (aiming) for (let d = 0; d < 4; d++) for (let i = 1; i <= 2; i++) { const x = h.x + E.DX[d] * i, y = h.y + E.DY[d] * i; if (!isFloor(x, y) || E.mobAt(s, x, y)) break; diamond(x, y, .8); g.fillStyle = 'rgba(240,214,150,.5)'; g.fill(); }

    /* tudo que fica de pé, do fundo para a frente */
    const rows = Array.from({ length: W + H + 2 }, () => []), put = (x, y, fn) => rows[Math.max(0, Math.min(W + H, Math.floor(x + y + .5)))].push([x + y, fn]);
    const all = s.mobs.filter(m => s.vis[at(m.x, m.y)]).map(m => ({ m, p: slide(m.id, m.x, m.y, dt) }));
    for (const m of s.mobs) if (!s.vis[at(m.x, m.y)]) pos.set(m.id, { x: m.x, y: m.y, f: 1 });
    all.push({ m: null, p: hp });
    for (const o of s.items) if (s.seen[at(o.x, o.y)]) put(o.x, o.y - .1, () => {
      const X = px(o.x, o.y), Y = py(o.x, o.y), rar = o.g ? o.g.rar : 0;
      g.globalAlpha = s.vis[at(o.x, o.y)] ? 1 : .4; oval('rgba(0,0,0,.45)', X, Y + R * .06, .34, .15);
      if (rar) { g.save(); g.globalCompositeOperation = 'lighter'; const l = g.createLinearGradient(0, Y - R * (1.6 + rar * .7), 0, Y); l.addColorStop(0, RAR[rar] + '00'); l.addColorStop(1, RAR[rar] + 'aa'); g.fillStyle = l; g.fillRect(X - R * .09, Y - R * (1.6 + rar * .7), R * .18, R * (1.6 + rar * .7)); g.drawImage(halo(RAR[rar]), X - R * .7, Y - R * .4, R * 1.4, R * .8); g.restore(); }
      draw(o.g ? o.g.w || o.g.slot : o.kind, o.x, o.y, o.g && o.g.w ? .62 : .56, { up: calm ? 0 : .04 + .04 * Math.sin(now / 400 + o.x), lean: o.g && o.g.w ? .5 : 0 }); g.globalAlpha = 1;
    });
    for (const q of s.graves) if (s.vis[at(q.x, q.y)]) put(q.x, q.y, () => { g.globalAlpha = .4; draw('draugr', q.x, q.y, .5); g.globalAlpha = 1; });
    for (const { m, p } of all) put(p.x, p.y, () => {
      const id = m ? m.id : 0, boss = m && E.MOBS[m.kind].boss, hit = now - (flash.get(id) || -1e9), size = boss ? 1.75 : 1;
      const hop = calm ? 0 : Math.min(.12, (p.far || 0) * .28), breath = calm ? 0 : Math.sin(now / 420 + id * 2) * (m && !m.awake ? .006 : .014);
      const side = m && m.awake ? Math.sign(px(hp.x, hp.y) - px(p.x, p.y)) || 1 : p.f;
      oval('rgba(0,0,0,.55)', px(p.x, p.y), py(p.x, p.y) + R * .06, .5 * size, .23 * size);
      if (!m && s.over && !s.won) { g.globalAlpha = .6; draw(s.cls, p.x, p.y, .95, { lean: 1.45, weapon: h.weapon }); g.globalAlpha = 1; return; }
      const o = { f: side, sq: breath, up: hop + (m && m.kind === 'espectro' && !calm ? .12 + .08 * Math.sin(now / 300) : 0), lean: m && m.charge && !calm ? Math.sin(now / 40) * .04 : hop * .4 * side, white: hit < 70, weapon: m ? '' : h.weapon };
      if (m && m.kind === 'espectro') g.globalAlpha = .88;
      draw(m ? m.kind : s.cls, p.x, p.y, size, o); g.globalAlpha = 1;
    });
    let ci = 0;
    for (let d = 0; d < rows.length; d++) {
      while (ci < cells.length && cells[ci][0] + cells[ci][1] <= d) { standing(cells[ci][0], cells[ci][1], set, L, now); ci++; }
      rows[d].sort((a, b) => a[0] - b[0]).forEach(q => q[1]());
    }

    /* luz: penumbra multiplicada por tochas, magia e lava */
    const lw = light.width, lh = light.height, q = lw / vw, flick = calm ? 1 : 1 + .04 * Math.sin(now / 95) + .03 * Math.sin(now / 41);
    lightG.globalCompositeOperation = 'source-over'; lightG.globalAlpha = 1; lightG.fillStyle = L.amb; lightG.fillRect(0, 0, lw, lh); lightG.globalCompositeOperation = 'lighter';
    const lamp = (x, y, z, color, a, up) => { const X = (px(x, y) + ox) * q, Y = (py(x, y) + oy - (up || 0) * R) * q, rx = z * R * q * 1.35, ry = rx * .72; lightG.globalAlpha = Math.min(1, a); lightG.drawImage(halo(color), X - rx, Y - ry, 2 * rx, 2 * ry); };
    lamp(hp.x, hp.y, (E.vision(s) * .72) * flick, '#ffc98a', .95, .6);
    for (const [x, y] of cells) {
      const i = at(x, y), c = s.map[i];
      if (c === E.WALL) { if (torchAt(x, y)) lamp(x + .3, y + .3, 2.7 * flick, L.fire, .85, .7); }
      else if (c === E.LAVA) lamp(x, y, 1.6, '#ff5a18', .7);
      else if (c === E.STAIRS) lamp(x, y, 2.6, s.locked ? '#a5201a' : '#ff6a2a', .8, .8);
      else if (c === E.WELL) lamp(x, y, 1.8, '#4fc8f0', .6, .3);
      else if (L.crystal && hash(x, y) % 17 === 0) lamp(x, y, 1.6, L.crystal, .6, .4);
    }
    for (const o of s.items) if (o.g && o.g.rar && s.vis[at(o.x, o.y)]) lamp(o.x, o.y, 1.3, RAR[o.g.rar], .6, .4);
    for (const { m, p } of all) if (m) { if (m.kind === 'brasa' || m.burn) lamp(p.x, p.y, 2.2 * flick, '#ff7a24', .8, .6); if (m.kind === 'espectro') lamp(p.x, p.y, 1.7, '#5fb8e0', .55, .6); if (E.MOBS[m.kind].boss) lamp(p.x, p.y, 3, '#ff4a30', .5, 1); }
    for (const e of fx) if (e.k === 'line' && e.jag) lamp(e.x2, e.y2, 3.4, '#a9e0ff', 1 - (now - e.at) / e.d, .6);
    screen(); g.globalCompositeOperation = 'multiply'; g.drawImage(light, 0, 0, vw, vh); g.globalCompositeOperation = 'source-over'; world();

    warn(false);
    for (const { m, p } of all) {
      const X = px(p.x, p.y), Y = py(p.x, p.y);
      if (!m && h.wall) { g.strokeStyle = '#9fd4ff'; g.lineWidth = R * .06; g.beginPath(); g.ellipse(X, Y - R * .95, R * .85, R * 1.25, 0, 0, 7); g.stroke(); g.fillStyle = 'rgba(120,180,255,.16)'; g.fill(); }
      if (!m) continue;
      const boss = E.MOBS[m.kind].boss;
      if (m.stun && !m.charge) oval('rgba(150,210,255,.35)', X, Y, .55, .27);
      if (m.hp < m.max && !boss) { const w = R * 1.1, y = Y - R * (m.kind === 'lobo' || m.kind === 'corvo' ? 1.75 : 2.5); g.fillStyle = '#050304'; g.fillRect(X - w / 2 - 1, y - 1, w + 2, R * .13 + 2); g.fillStyle = '#c42418'; g.fillRect(X - w / 2, y, w * m.hp / m.max, R * .13); }
    }
    for (const o of s.items) if (o.g && s.vis[at(o.x, o.y)]) label(px(o.x, o.y), py(o.x, o.y) - R * .95, o.g.name, RAR[o.g.rar]);

    fx = fx.filter(e => now - e.at < e.d); g.textAlign = 'center'; g.lineCap = 'round';
    for (const e of fx) {
      const v = Math.max(0, (now - e.at) / e.d), X = px(e.x, e.y), Y = py(e.x, e.y);
      g.globalAlpha = 1 - v * v;
      if (e.k === 'text') {
        g.font = '800 ' + Math.round(R * .52 * e.size) + 'px "Alegreya Sans",sans-serif'; g.lineWidth = R / 8; g.lineJoin = 'round'; g.strokeStyle = '#050304'; g.fillStyle = e.c;
        const y = Y - R * (1.9 + (calm ? 0 : v * .8)); g.strokeText(e.t, X, y); g.fillText(e.t, X, y);
      } else if (e.k === 'die') { g.globalAlpha *= .75; draw(e.id, e.x, e.y, (E.MOBS[e.id].boss ? 1.75 : 1) * (1 + v * .15), { white: 1, up: v * .4 }); }
      else if (e.k === 'ghost') { g.globalAlpha *= .35; draw(s.cls, e.x, e.y, 1, { weapon: h.weapon, f: hp.f }); }
      else if (e.k === 'tiles') { g.fillStyle = e.c; g.globalAlpha *= .75; for (const i of e.tiles) if (s.seen[i]) { diamond(i % W, i / W | 0, 1); g.fill(); } }
      else if (e.k === 'ring') onGround(e.x, e.y, () => { g.strokeStyle = '#ff6a2a'; g.lineWidth = .3 * (1 - v); g.beginPath(); g.arc(0, 0, .7 + v * .9, 0, 7); g.stroke(); });
      else if (e.k === 'pillar') { g.globalCompositeOperation = 'lighter'; g.globalAlpha *= .8; g.drawImage(halo('#ffc04a'), X - R * .9, Y - R * 4, R * 1.8, R * 4.8); g.globalCompositeOperation = 'source-over'; }
      else if (e.k === 'swing') {
        g.save(); g.translate(0, -R * .8);
        onGround(e.x, e.y, () => {
          g.rotate(e.a); g.strokeStyle = g.fillStyle = '#ffe9c4';
          if (e.w === 'lanca') { g.lineWidth = .14 * (1 - v); g.beginPath(); g.moveTo(.4, 0); g.lineTo(1.5 + v, 0); g.stroke(); }
          else if (e.w === 'martelo') { g.lineWidth = .18 * (1 - v); g.beginPath(); g.arc(1, 0, .2 + v * .7, 0, 7); g.stroke(); }
          else { const w = e.w === 'machado' ? 1.3 : .8, to = -w + 2 * w * Math.min(1, v * 1.8), from = -w + 2 * w * Math.max(0, v * 1.8 - .8); g.beginPath(); g.arc(0, 0, 1.25, from, to); g.arc(0, 0, .85, to, from, true); g.fill(); }
        }); g.restore();
      } else {
        const Y1 = Y - R, X2 = px(e.x2, e.y2), Y2 = py(e.x2, e.y2) - R, ray = () => { g.beginPath(); g.moveTo(X, Y1); if (e.jag) for (let i = 1; i < 7; i++) g.lineTo(X + (X2 - X) * i / 7 + (Math.random() - .5) * R * .6, Y1 + (Y2 - Y1) * i / 7 + (Math.random() - .5) * R * .6); g.lineTo(X2, Y2); g.stroke(); };
        if (e.jag) { g.strokeStyle = '#4f9cff88'; g.lineWidth = R * .24; ray(); }
        g.strokeStyle = e.c; g.lineWidth = R * .07; ray();
      }
      g.globalAlpha = 1;
    }
    sparks = sparks.filter(e => (e.life -= dt / 560) > 0).slice(-160);
    g.globalCompositeOperation = 'lighter';
    for (const e of sparks) { e.x += e.vx * dt / 1000 * .5; e.y += e.vy * dt / 1000 * .5; e.up = (e.up || .8) + dt / 1000 * (1.4 - (1 - e.life) * 4); g.globalAlpha = e.life; g.fillStyle = e.c; g.beginPath(); g.arc(px(e.x - .5, e.y - .5), py(e.x - .5, e.y - .5) - Math.max(0, e.up) * R, e.z * R * e.life * 1.1, 0, 7); g.fill(); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';

    screen();
    const cold = Math.min(1, s.ft / E.coldLimit(s));
    if (!calm) { /* a neve engrossa conforme o frio chega */
      const kind = cold > .85 ? 'snow' : L.air, up = kind === 'ember' || kind === 'spark', n = Math.round(motes.length * quality * (kind === 'snow' ? .35 + .65 * cold : kind ? .4 : 0));
      g.fillStyle = up ? L.fire : '#d9e2e8';
      for (let i = 0; i < n; i++) {
        const m = motes[i], v = m[2], y = ((m[1] + now * v * (up ? -.00004 : .00005 + cold * .0001)) % 1 + 1) % 1, x = ((m[0] - now * v * .00007 * cold + Math.sin(now / 900 + i) * .01) % 1 + 1) % 1;
        g.globalAlpha = up ? .4 + .4 * Math.sin(now / 300 + i) : .55; const z = v * 2.2 * scale; g.fillRect(x * vw, y * vh, z, z);
      }
      g.globalAlpha = 1;
    }
    const frost = Math.max(0, cold - .8) * 2.4, hurt = h.hp * 3 < h.max ? .4 : 0, edge = (col, a) => {
      const v = g.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * .4, vw / 2, vh / 2, Math.hypot(vw, vh) * .54); v.addColorStop(0, `rgba(${col},0)`); v.addColorStop(1, `rgba(${col},${a})`); g.fillStyle = v; g.fillRect(0, 0, vw, vh);
    };
    edge('2,1,2', .6); if (frost) edge('170,205,230', frost); if (hurt) edge('150,10,6', hurt);
    if (banner > 0) {
      banner -= dt;
      const Q = E.REALMS[s.floor - 1], z = Math.min(vw / 7, 76 * scale, vh / 8.5), y = vh * (vw > vh * 1.7 ? .01 : .13);
      g.globalAlpha = Math.min(1, Math.max(0, banner) / 500); const b = g.createLinearGradient(0, 0, vw, 0); b.addColorStop(0, 'rgba(5,3,4,0)'); b.addColorStop(.25, 'rgba(5,3,4,.9)'); b.addColorStop(.75, 'rgba(5,3,4,.9)'); b.addColorStop(1, 'rgba(5,3,4,0)'); g.fillStyle = b; g.fillRect(0, y, vw, z * 2);
      g.fillStyle = '#e2563a'; g.font = '700 ' + Math.round(z) + 'px "Grenze Gotisch",Palatino,serif'; g.fillText(Q.name, vw / 2, y + z);
      g.fillStyle = '#e8dcc6'; g.font = '500 ' + Math.round(Math.min(18 * scale, vw / 22)) + 'px "Alegreya Sans",sans-serif'; g.fillText(Q.note, vw / 2, y + z * 1.6); g.globalAlpha = 1;
    }
  }
  requestAnimationFrame(frame);
  loadRank();
})();
