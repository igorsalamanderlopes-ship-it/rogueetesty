(function () {
  'use strict';
  const E = window.Engine, { A, W, H, at } = E;
  const $ = q => document.querySelector(q);
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const big = id => { const c = document.createElement('canvas'); c.width = c.height = 16; c.getContext('2d').drawImage(Art.sprite(id), 0, 0); c.setAttribute('aria-hidden', 'true'); return c; };
  const fmt = n => Number(n).toLocaleString('pt-BR');

  let s = null, hero = '', ranking = null;

  /* ---------- abertura ---------- */
  (function drawStone() {
    const band = ['fehu', 'isa', 'mannaz', 'berkano', 'uruz', 'laguz', 'uruz', 'isa', 'tiwaz', 'raido'];
    const slab = 'M70 505C78 400 78 330 48 250C10 140 80 18 200 18S390 140 352 250C322 330 322 400 330 505Z';
    const rays = Array.from({ length: 8 }, (_, i) => `<path d="M200 128Q222 108 206 84" transform="rotate(${i * 45} 200 128)"/>`).join('');
    const waves = [386, 402].map(y => `<path d="M96 ${y}q13 -13 26 0t26 0t26 0t26 0t26 0t26 0t26 0t26 0"/>`).join('');
    const shields = [138, 160, 182, 204, 226, 248].map(x => `<circle cx="${x + 7}" cy="352" r="9" fill="#cbbfa6"/><circle cx="${x + 7}" cy="352" r="2"/>`).join('');
    $('#stone').innerHTML = `
      <path d="${slab}" fill="#8d816b" transform="translate(9 7)"/><path d="${slab}" fill="#cbbfa6"/>
      <g fill="none" stroke="#a89c84" stroke-width="2"><path d="M60 170l26 18-8 22M336 300l-22 14 6 26M250 40l10 22-16 14M96 470l30-8"/></g>
      <g fill="none" stroke="#8c2417" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
        <path d="M98 480C104 400 100 320 74 246C44 146 104 46 200 46S356 146 326 246C300 320 296 400 302 480"/>
        <circle cx="200" cy="128" r="50"/><circle cx="200" cy="128" r="9" fill="#8c2417"/><g stroke-width="6">${rays}</g>
        <path d="M200 340V204M150 214H250V300Q200 318 150 300Z"/><path stroke-width="4" d="M175 214V308M225 214V308M150 240H250M150 270H250"/>
        <path d="M104 318Q92 306 104 296Q118 292 116 306Q116 346 140 362H260Q284 346 284 306Q282 292 296 296Q308 306 296 318"/>
        <g stroke-width="5">${shields}${waves}</g>
      </g>
      <g fill="none" stroke="#8c2417" stroke-width="1.5" stroke-linecap="square">${band.map((r, i) => `<path transform="translate(${115 + i * 17.2} 432) scale(1.5 2.1)" d="${Art.RUNE_PATHS[r]}"/>`).join('')}</g>`;
  })();

  Object.entries(E.CLASSES).forEach(([id, c], i) => {
    const l = el('label', null, 'cls'), r = document.createElement('input');
    r.type = 'radio'; r.name = 'cls'; r.value = id; r.checked = i === 0;
    l.append(r, big(id), el('strong', c.name), el('small', c.skill + ': ' + c.desc));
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
      li.append(big(known), info, el('span', fmt(r.score), 'pts'));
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
    pos.clear(); fx = []; flash.clear(); cam = null; banner = 1600;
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
    if (!E.step(s, a)) return;
    if (s.floor !== floor) { pos.clear(); fx = []; cam = null; banner = 1600; }
    effects(); hud();
    if (s.over) setTimeout(() => s && s.over && ending(), calm ? 0 : 650);
    else if (s.pending) choice();
    else $('#modal').hidden = true;
  }

  const KEYS = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3, Space: 4, KeyQ: 5, KeyE: 6, Digit1: 7, Digit2: 8, Digit3: 9, Numpad1: 7, Numpad2: 8, Numpad3: 9 };
  let last = 0;
  addEventListener('keydown', e => {
    if (!s || s.over || e.ctrlKey || e.metaKey || e.altKey || !(e.code in KEYS)) return;
    if (s.pending && e.code === 'Space') return;
    e.preventDefault();
    const now = performance.now();
    if (e.repeat && now - last < 110) return;
    last = now;
    play(KEYS[e.code]);
  });
  $('#pad').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) { play(+b.dataset.a); b.blur(); }
  });
  const cv = $('#cv'), g = cv.getContext('2d');
  let down = null;
  cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  cv.addEventListener('pointerup', e => {
    if (!down || !s) return;
    let dx = e.clientX - down[0], dy = e.clientY - down[1];
    down = null;
    if (Math.hypot(dx, dy) < 24) {
      const r = cv.getBoundingClientRect();
      dx = (e.clientX - r.left) * dpr - (s.hero.x * T + T / 2 - cam.x); dy = (e.clientY - r.top) * dpr - (s.hero.y * T + T / 2 - cam.y);
      if (Math.max(Math.abs(dx), Math.abs(dy)) < T / 2) return play(A.WAIT);
    }
    play(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? A.RIGHT : A.LEFT) : (dy > 0 ? A.DOWN : A.UP));
  });

  /* ---------- painel ---------- */
  function bar(q, v, max, text, low) {
    const b = $('.' + q);
    b.firstElementChild.style.width = Math.max(0, Math.min(100, v / max * 100)) + '%';
    b.lastElementChild.textContent = text;
    b.classList.toggle('low', !!low);
  }
  function hud() {
    const h = s.hero, left = E.coldLimit(s) - s.ft, c = E.CLASSES[s.cls];
    bar('hp', h.hp, h.max, 'Vida ' + h.hp + '/' + h.max, h.hp * 3 < h.max);
    bar('xp', h.xp, E.need(h.lvl), 'Nível ' + h.lvl);
    bar('cold', Math.max(0, left), E.coldLimit(s), left > 0 ? 'Frio em ' + left : 'Frio mortal', left <= 30);
    $('#stats').replaceChildren(...[['Ataque', E.heroAtk(s)], ['Defesa', E.heroDef(s)], ['Prata', s.silver], ['Pontos', E.score(s)]].map(([k, v]) => {
      const d = el('div'); d.append(el('dt', k), el('dd', v)); return d;
    }));
    $('#runes').innerHTML = Object.entries(h.runes).map(([r, n]) => `<span title="${E.RUNES[r].name}: ${E.RUNES[r].desc}">${Art.runeSvg(r)}${n > 1 ? n : ''}</span>`).join('');
    $('#log').replaceChildren(...s.msgs.slice(innerWidth > 860 ? -7 : -1).map(m => el('p', m)));
    const sk = $('#skill'), po = $('#potion');
    sk.replaceChildren(c.skill, el('small', h.wall ? 'ativa: ' + h.wall : h.cd ? 'em ' + h.cd + ' turnos' : 'pronta (E)'));
    sk.className = h.cd ? '' : 'ready';
    po.replaceChildren('Hidromel', el('small', h.pot + ' de 4 (Q)'));
    po.className = h.pot && h.hp < h.max ? 'ready' : '';
    $('#realm').textContent = E.REALMS[s.floor - 1].name;
    $('#path').innerHTML = E.REALMS.map((r, i) => `<i class="${i < s.floor ? 'on' : ''}${r.boss ? ' b' : ''}"></i>`).join('');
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
    wrap.append(big(s.cls), info);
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
  const LOOK = [
    ['#b9ae93', '#afa488', '#6b6a55', '#494a3d', 'snow'], ['#d3d0b4', '#c8c6a8', '#7d8f78', '#566754', ''], ['#8f8378', '#867a70', '#4c4045', '#33292f', ''],
    ['#a8b07f', '#9ea675', '#5e6b3e', '#414b2b', ''], ['#a3b3b8', '#98a9af', '#566a78', '#3a4b58', 'snow'], ['#a9c6cc', '#9dbcc4', '#4a7282', '#31505f', 'snow'],
    ['#8d6a5e', '#836055', '#4b2a27', '#331a19', 'ember'], ['#8b8a98', '#81808f', '#45425a', '#2e2b40', ''], ['#dccb9d', '#d2c090', '#9a7436', '#6c4f24', 'snow']
  ];
  let dpr = 1, T = 48, vw = 0, vh = 0, cam = null, fx = [], banner = 0, shake = 0, prev = 0;
  const pos = new Map(), flash = new Map(), motes = Array.from({ length: 110 }, () => [Math.random(), Math.random(), .4 + Math.random()]);
  const hash = (x, y) => ((Math.imul(x * 73 + 11, 19349663) ^ Math.imul(y * 37 + 5, 83492791) ^ s.floor * 7919) >>> 0) % 1000;

  function resize() {
    dpr = Math.min(3, devicePixelRatio || 1);
    const r = $('#stage').getBoundingClientRect();
    if (!r.width) return;
    vw = cv.width = Math.round(r.width * dpr); vh = cv.height = Math.round(r.height * dpr);
    const want = Math.max(32, Math.min(56, r.width / 13));
    T = 16 * Math.max(2, Math.round(want * dpr / 16));
  }
  new ResizeObserver(resize).observe($('#stage'));

  function effects() {
    const h = s.hero, now = performance.now();
    const text = (x, y, t, c, size) => fx.push({ k: 'text', x, y, t, c, size: size || 1, at: now, d: 750 });
    for (const e of s.ev) {
      if (e.t === 'hit') { flash.set(e.id, now); text(e.x, e.y, e.v, { crit: '#ffd75e', burn: '#ff9a4d', bolt: '#a9e6f5' }[e.tag] || '#fff', e.tag === 'crit' ? 1.5 : 1); }
      if (e.t === 'hurt') { flash.set(0, now); text(h.x, h.y, '-' + e.v, '#ff7a66', 1.2); shake = calm ? 0 : Math.min(10, 3 + e.v / 2); }
      if (e.t === 'heal') text(h.x, h.y, '+' + e.v, '#b6ea8c');
      if (e.t === 'dodge') text(h.x, h.y, 'esquivou', '#fff', .8);
      if (e.t === 'block') text(h.x, h.y, 'bloqueou', '#a9dbe6', .8);
      if (e.t === 'level') text(h.x, h.y - .4, 'nível ' + h.lvl, '#ffd75e', 1.2);
      if (e.t === 'die') fx.push({ k: 'die', x: e.x, y: e.y, id: e.kind, at: now, d: 380 });
      if (e.t === 'bolt') fx.push({ k: 'line', x: h.x, y: h.y, x2: e.x, y2: e.y, c: '#c9f2ff', jag: 1, at: now, d: 260 });
      if (e.t === 'arrow') fx.push({ k: 'line', x: e.x, y: e.y, x2: h.x, y2: h.y, c: '#f3e9d4', at: now, d: 180 });
      if (e.t === 'slam') fx.push({ k: 'tiles', tiles: e.tiles, c: e.fire ? '#ff8a30' : '#fff', at: now, d: 300 });
      if (e.t === 'fury') fx.push({ k: 'ring', x: h.x, y: h.y, at: now, d: 300 });
      if (e.t === 'swing' || e.t === 'lunge') { const p = pos.get(e.t === 'swing' ? 0 : e.id); if (p) { p.x += e.dx * .45; p.y += e.dy * .45; } }
      if (e.t === 'wake') { const m = s.mobs.find(o => o.id === e.id); if (m) text(m.x, m.y, '!', '#ff7a66', 1.4); }
    }
  }

  function slide(id, x, y, dt) {
    let p = pos.get(id);
    if (!p) pos.set(id, p = { x, y });
    const k = calm ? 1 : 1 - Math.exp(-dt / 38);
    p.x += (x - p.x) * k; p.y += (y - p.y) * k;
    return p;
  }

  function tile(x, y, L) {
    const c = s.map[at(x, y)], px = x * T, py = y * T, u = T / 16, n = hash(x, y);
    const r = (col, a, b, w, h) => { g.fillStyle = col; g.fillRect(px + a * u, py + b * u, w * u, h * u); };
    if (c === E.WALL) {
      const front = y + 1 < H && s.map[at(x, y + 1)] !== E.WALL;
      r(L[2], 0, 0, 16, 16);
      if (front) {
        r(L[3], 0, 7, 16, 9); r('#0004', 0, 15, 16, 1); r('#ffffff2e', 0, 6, 16, 1);
        r('#0003', 0, 11, 16, 1); r('#0003', n % 2 ? 5 : 10, 7, 1, 4); r('#0003', n % 2 ? 11 : 4, 12, 1, 3);
        if (n % 9 === 0) { r('#d9583f', 7, 8, 1, 6); r('#d9583f', 8, 8, 1, 1); r('#d9583f', 9, 9, 1, 2); r('#d9583f', 8, 11, 1, 1); }
      } else if (n % 4 === 0) r('#0002', n % 11, n % 7 + 3, 4, 1);
      return;
    }
    r((x + y) % 2 ? L[0] : L[1], 0, 0, 16, 16);
    if (n % 5 === 0) { r('#0000001c', n % 10 + 1, n % 8 + 3, 4, 1); r('#0000001c', n % 10 + 4, n % 8 + 4, 1, 2); }
    if (n % 13 === 0) r('#ffffff40', n % 9 + 2, n % 11 + 2, 2, 1);
    if (y > 0 && s.map[at(x, y - 1)] === E.WALL) r('#00000038', 0, 0, 16, 3);
    if (c === E.LAVA) {
      const w = calm ? 0 : Math.sin(performance.now() / 400 + n);
      r('#8f2410', 0, 0, 16, 16); r('#e8551f', 1, 1, 14, 14); r('#ffb03a', 3 + w, 4, 5, 2); r('#ffb03a', 8 - w, 10, 5, 2);
    } else if (c === E.STAIRS) {
      r('#1c1312', 1, 1, 14, 14);
      if (s.locked) { r('#6b7579', 2, 2, 12, 12); r('#b23a2a', 7, 4, 2, 8); r('#b23a2a', 5, 6, 6, 2); }
      else [['#f3e9d4', 2], ['#cfc6b1', 5], ['#9b917d', 8], ['#4a4648', 11]].forEach(([k, b], i) => r(k, 2 + i, b, 12 - 2 * i, 2));
    } else if (c === E.WELL || c === E.DRYWELL) {
      r('#1c1312', 2, 2, 12, 12); r('#9b917d', 3, 3, 10, 10); r('#1c1312', 4, 4, 8, 8);
      if (c === E.WELL) { r('#4c84a1', 5, 5, 6, 6); r('#c5e7ee', 6, 6, 3, 1); }
    }
  }

  function draw(id, x, y, k, white) {
    const size = T * (k || 1);
    g.drawImage(Art.sprite(id, white), Math.round(x * T + (T - size) / 2), Math.round(y * T + T - size), size, size);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(60, now - prev); prev = now;
    if (!s || !vw || $('#game').hidden) return;
    const h = s.hero, L = LOOK[s.floor - 1], hp = slide(0, h.x, h.y, dt);
    const fit = (c, view, size) => size <= view ? (size - view) / 2 : Math.max(-2.5 * T, Math.min(size - view + 2.5 * T, c - view / 2));
    const cx = fit(h.x * T + T / 2, vw, W * T), cy = fit(h.y * T + T / 2, vh, H * T);
    if (!cam) cam = { x: cx, y: cy };
    const k = calm ? 1 : 1 - Math.exp(-dt / 90);
    cam.x += (cx - cam.x) * k; cam.y += (cy - cam.y) * k;
    shake = Math.max(0, shake - dt / 25);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#0f1416'; g.fillRect(0, 0, vw, vh);
    g.translate(Math.round(-cam.x + (Math.random() - .5) * shake * dpr), Math.round(-cam.y + (Math.random() - .5) * shake * dpr));
    const x0 = Math.max(0, Math.floor(cam.x / T)), x1 = Math.min(W - 1, Math.ceil((cam.x + vw) / T)), y0 = Math.max(0, Math.floor(cam.y / T)), y1 = Math.min(H - 1, Math.ceil((cam.y + vh) / T));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (s.seen[at(x, y)]) tile(x, y, L);

    /* aviso de golpe */
    const pulse = calm ? .5 : .42 + .16 * Math.sin(now / 110);
    for (const m of s.mobs) if (m.charge) for (const i of m.charge.tiles) {
      if (!s.vis[i]) continue;
      const x = i % W * T, y = (i / W | 0) * T;
      g.fillStyle = 'rgba(216,40,24,' + (m.charge.t > 1 ? pulse * .55 : pulse) + ')'; g.fillRect(x, y, T, T);
      g.strokeStyle = '#d82818'; g.lineWidth = T / 16; g.strokeRect(x + T / 16, y + T / 16, T - T / 8, T - T / 8);
    }
    for (const o of s.items) if (s.seen[at(o.x, o.y)]) draw(o.kind, o.x, o.y);
    for (const q of s.graves) if (s.vis[at(q.x, q.y)]) { g.globalAlpha = .45; draw('draugr', q.x, q.y + .25, .7); g.globalAlpha = 1; }

    /* penumbra */
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = at(x, y);
      if (!s.seen[i]) continue;
      const a = s.vis[i] ? Math.max(0, Math.hypot(x - hp.x, y - hp.y) - 3.5) * .06 : .66;
      if (a > 0) { g.fillStyle = 'rgba(12,20,26,' + Math.min(.66, a) + ')'; g.fillRect(x * T, y * T, T, T); }
    }

    const all = s.mobs.filter(m => s.vis[at(m.x, m.y)]).map(m => ({ m, p: slide(m.id, m.x, m.y, dt) }));
    for (const m of s.mobs) if (!s.vis[at(m.x, m.y)]) pos.set(m.id, { x: m.x, y: m.y });
    all.push({ m: null, p: hp });
    all.sort((a, b) => a.p.y - b.p.y);
    for (const { m, p } of all) {
      const id = m ? m.id : 0, boss = m && E.MOBS[m.kind].boss, lit = now - (flash.get(id) || -1e9) < 90;
      const bob = calm ? 0 : Math.abs(Math.sin(now / 260 + id)) * .04, size = boss ? 1.6 : 1;
      g.fillStyle = '#0004'; g.fillRect((p.x + .15) * T, (p.y + .88) * T, T * .7, T * .1);
      if (!m && s.over && !s.won) { g.globalAlpha = .35; draw(s.cls, p.x, p.y + .2, .9); g.globalAlpha = 1; continue; }
      if (m && m.kind === 'espectro') g.globalAlpha = .82;
      draw(m ? m.kind : s.cls, p.x, p.y - .06 - (m && !m.awake ? 0 : bob), size, lit ? '#ffffff' : '');
      g.globalAlpha = 1;
      if (!m && h.wall) { g.strokeStyle = '#a9dbe6'; g.lineWidth = T / 12; g.beginPath(); g.arc((p.x + .5) * T, (p.y + .5) * T, T * .62, 0, 7); g.stroke(); }
      if (m) {
        if (m.stun && !m.charge) { g.fillStyle = 'rgba(169,219,230,.45)'; g.fillRect(p.x * T, (p.y + .75) * T, T, T * .2); }
        if (m.burn) { g.fillStyle = '#ff9a4d'; g.fillRect((p.x + .1) * T, (p.y + .1) * T, T * .14, T * .14); }
        if (m.hp < m.max && !boss) {
          g.fillStyle = '#1c1312'; g.fillRect((p.x + .1) * T, (p.y - .1) * T, T * .8, T * .12);
          g.fillStyle = '#e0533f'; g.fillRect((p.x + .13) * T, (p.y - .08) * T, T * .74 * m.hp / m.max, T * .08);
        }
      }
    }

    fx = fx.filter(f => now - f.at < f.d);
    g.textAlign = 'center';
    for (const f of fx) {
      const q = Math.max(0, (now - f.at) / f.d), X = (f.x + .5) * T, Y = (f.y + .5) * T;
      g.globalAlpha = 1 - q * q;
      if (f.k === 'text') {
        g.font = '800 ' + Math.round(T * .42 * f.size) + 'px "Alegreya Sans",sans-serif';
        g.lineWidth = T / 9; g.lineJoin = 'round'; g.strokeStyle = '#1c1312'; g.fillStyle = f.c;
        const y = Y - T * (.35 + (calm ? 0 : q * .6));
        g.strokeText(f.t, X, y); g.fillText(f.t, X, y);
      } else if (f.k === 'die') draw(f.id, f.x, f.y - q * .3, (E.MOBS[f.id].boss ? 1.6 : 1) * (1 - q * .4), '#ffffff');
      else if (f.k === 'tiles') { g.fillStyle = f.c; for (const i of f.tiles) if (s.seen[i]) g.fillRect(i % W * T, (i / W | 0) * T, T, T); }
      else if (f.k === 'ring') { g.strokeStyle = '#ff7a4a'; g.lineWidth = T / 5; g.beginPath(); g.arc(X, Y, T * (.6 + q), 0, 7); g.stroke(); }
      else {
        const X2 = (f.x2 + .5) * T, Y2 = (f.y2 + .5) * T;
        g.strokeStyle = f.c; g.lineWidth = T / 12; g.beginPath(); g.moveTo(X, Y);
        if (f.jag) for (let i = 1; i < 6; i++) g.lineTo(X + (X2 - X) * i / 6 + (Math.random() - .5) * T * .5, Y + (Y2 - Y) * i / 6 + (Math.random() - .5) * T * .5);
        g.lineTo(X2, Y2); g.stroke();
      }
      g.globalAlpha = 1;
    }

    /* tempo: a neve engrossa conforme o frio chega */
    g.setTransform(1, 0, 0, 1, 0, 0);
    const cold = Math.min(1, s.ft / E.coldLimit(s)), ember = L[4] === 'ember';
    if (!calm) {
      const n = Math.round(motes.length * (L[4] ? .3 + .7 * cold : Math.max(0, cold - .5) * 2));
      g.fillStyle = ember && cold < 1 ? '#ff9a4d' : '#f2fbff'; g.globalAlpha = .75;
      for (let i = 0; i < n; i++) {
        const m = motes[i], v = m[2], y = ((m[1] + now * v * (ember && cold < 1 ? -.00004 : .00005 + cold * .0001)) % 1 + 1) % 1, x = ((m[0] - now * v * .00006 * cold + Math.sin(now / 900 + i) * .008) % 1 + 1) % 1;
        const z = Math.ceil(v * 2.4) * dpr; g.fillRect(x * vw, y * vh, z, z);
      }
      g.globalAlpha = 1;
    }
    if (cold > .8) {
      const v = g.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * .35, vw / 2, vh / 2, Math.max(vw, vh) * .62);
      v.addColorStop(0, 'rgba(169,219,230,0)'); v.addColorStop(1, 'rgba(169,219,230,' + (cold - .8) * 2.6 + ')');
      g.fillStyle = v; g.fillRect(0, 0, vw, vh);
    }
    if (banner > 0) {
      banner -= dt;
      const a = Math.min(1, banner / 500), R = E.REALMS[s.floor - 1], z = Math.min(vw / 9, 60 * dpr);
      g.globalAlpha = a; g.fillStyle = 'rgba(122,34,25,.94)'; g.fillRect(0, vh * .66, vw, z * 2.3);
      g.fillStyle = '#f4ead6'; g.font = Math.round(z) + 'px Metamorphous,Palatino,serif'; g.fillText(R.name, vw / 2, vh * .66 + z * 1.15);
      g.font = '500 ' + Math.round(Math.min(18 * dpr, vw / 24)) + 'px "Alegreya Sans",sans-serif'; g.fillText(R.note, vw / 2, vh * .66 + z * 1.85);
      g.globalAlpha = 1;
    }
  }
  requestAnimationFrame(frame);
  loadRank();
})();
