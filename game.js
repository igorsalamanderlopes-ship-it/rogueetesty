(function () {
  'use strict';
  const E = window.Engine, { A, W, H, at } = E;
  const $ = q => document.querySelector(q);
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const big = (id, weapon) => { const c = Scene.make(192, 192); c.getContext('2d').drawImage(Art.sprite(id, 192, weapon), 0, 0); c.setAttribute('aria-hidden', 'true'); return c; };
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
    pos.clear(); fx = []; flash.clear(); cam = null; banner = 1600; walk = null; aim(false);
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
    if (s.floor !== floor) { pos.clear(); fx = []; cam = null; banner = 1600; walk = null; }
    effects(); hud();
    if (s.over) setTimeout(() => s && s.over && ending(), calm ? 0 : 650);
    else if (s.pending) choice();
    else $('#modal').hidden = true;
  }

  const KEYS = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3, Space: 4, KeyQ: 5, KeyE: 6, Digit1: 7, Digit2: 8, Digit3: 9, Numpad1: 7, Numpad2: 8, Numpad3: 9 };
  let last = 0, aiming = false, walk = null;
  function aim(on) { aiming = on && !!s && !s.hero.dash; $('#dash').classList.toggle('aim', aiming); }
  function move(d) { walk = null; const dash = aiming; aim(false); play(dash ? A.DASH + d : d); }
  addEventListener('keydown', e => {
    if (!s || s.over || e.ctrlKey || e.metaKey || e.altKey || !(e.code in KEYS)) return;
    if (s.pending && e.code === 'Space') return;
    e.preventDefault();
    const now = performance.now(), a = KEYS[e.code];
    if (e.repeat && now - last < 110) return;
    last = now;
    if (a > 3) { walk = null; return play(a); }
    if (e.shiftKey) { if (e.repeat) return; aim(true); }
    move(a);
  });

  /* botões: segurar uma direção repete o passo */
  let hold = 0;
  const release = () => { clearInterval(hold); hold = 0; };
  $('#pad').addEventListener('pointerdown', e => {
    const b = e.target.closest('button');
    if (!b || e.button) return;
    e.preventDefault(); release();
    if (b.dataset.a === 'dash') return aim(!aiming);
    const a = +b.dataset.a;
    if (a > 3) { walk = null; return play(a); }
    move(a);
    hold = setInterval(() => { if (s && !s.pending && !s.over && !threat()) move(a); else release(); }, 150);
  });
  $('#pad').addEventListener('click', e => { /* teclado e leitores de tela */
    const b = e.target.closest('button');
    if (!b || e.detail) return;
    if (b.dataset.a === 'dash') aim(!aiming); else if (+b.dataset.a < 4) move(+b.dataset.a); else play(+b.dataset.a);
  });
  ['pointerup', 'pointercancel', 'blur'].forEach(n => addEventListener(n, release));
  $('#pad').addEventListener('contextmenu', e => e.preventDefault());

  /* toque no mapa: anda até a casa; deslizar dá um passo */
  const threat = () => s.mobs.some(m => m.awake && s.vis[at(m.x, m.y)]);
  function toward(goal) {
    const h = s.hero, map = s.map.map((c, i) => i !== goal && (!s.seen[i] || c === E.LAVA) ? E.WALL : c);
    if (map[goal] === E.WALL || !s.seen[goal]) return -1;
    const d = E.distances(map, goal);
    let best = -1, v = 1e9;
    for (let k = 0; k < 4; k++) {
      const i = at(h.x + E.DX[k], h.y + E.DY[k]), m = E.mobAt(s, h.x + E.DX[k], h.y + E.DY[k]);
      if (d[i] >= 0 && d[i] < v && (!m || i === goal)) { v = d[i]; best = k; }
    }
    return best;
  }
  function autoWalk(now) {
    if (walk == null || now < walk.at) return;
    if (s.over || s.pending || walk.goal === at(s.hero.x, s.hero.y)) { walk = null; return; }
    const d = toward(walk.goal), w = walk;
    if (d < 0) { walk = null; return; }
    play(d);
    if (walk !== w || threat() || s.ev.some(e => e.t === 'hurt')) walk = null; else w.at = now + 95;
  }
  const cv = $('#cv'), g = cv.getContext('2d');
  let down = null;
  cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  cv.addEventListener('pointerup', e => {
    if (!down || !s || !cam) return;
    const dx = e.clientX - down[0], dy = e.clientY - down[1];
    down = null;
    if (Math.hypot(dx, dy) >= 24) return move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? A.RIGHT : A.LEFT) : (dy > 0 ? A.DOWN : A.UP));
    const r = cv.getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) * dpr + cam.x) / T), y = Math.floor(((e.clientY - r.top) * dpr + cam.y) / T);
    const h = s.hero, ax = x - h.x, ay = y - h.y;
    if (aiming && (ax || ay)) return move(Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? A.RIGHT : A.LEFT) : (ay > 0 ? A.DOWN : A.UP));
    if (!ax && !ay) return play(A.WAIT);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    walk = { goal: at(x, y), at: 0 };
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
    $('#runes').innerHTML = `<span class="gear" title="${E.WEAPONS[h.weapon].desc}">${E.WEAPONS[h.weapon].name}${h.wpn ? ' +' + h.wpn : ''}</span>` + Object.entries(h.runes).map(([r, n]) => `<span title="${E.RUNES[r].name}: ${E.RUNES[r].desc}">${Art.runeSvg(r)}${n > 1 ? n : ''}</span>`).join('');
    $('#log').replaceChildren(...s.msgs.slice(innerWidth > 860 ? -7 : -1).map(m => el('p', m)));
    const sk = $('#skill'), po = $('#potion');
    sk.replaceChildren(c.skill, el('small', h.wall ? 'ativa: ' + h.wall : h.cd ? 'em ' + h.cd + ' turnos' : 'pronta'));
    sk.className = h.cd ? '' : 'ready';
    po.replaceChildren('Hidromel', el('small', h.pot + ' de 4'));
    po.className = h.pot && h.hp < h.max ? 'ready' : '';
    const da = $('#dash');
    da.replaceChildren('Esquiva', el('small', h.dash ? 'em ' + h.dash + ' turnos' : 'pronta'));
    da.classList.toggle('ready', !h.dash); if (h.dash) aim(false);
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
    } else if (p.type === 'weapon') {
      box.innerHTML = '<h2 id="mt">Uma arma no chão</h2><p>Trocar de arma muda o seu golpe. A outra fica para trás.</p>';
      const face = (w, v, verb) => `<strong>${verb}</strong>${E.WEAPONS[w].name} +${v}. ${E.WEAPONS[w].desc}`;
      add(face(p.w, p.v, 'Pegar'), 7); add(face(h.weapon, h.wpn, 'Ficar com a sua'), 9);
      opts.classList.add('two');
      [p.w, h.weapon].forEach((w, i) => opts.children[i].prepend(big(w)));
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
  let dpr = 1, T = 48, vw = 0, vh = 0, inset = 0, cam = null, fx = [], sparks = [], banner = 0, shake = 0, prev = 0;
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
    dpr = Math.min(2, devicePixelRatio || 1);
    const land = $('#land'), k = land.getBoundingClientRect();
    if (k.width) { land.width = Math.round(k.width * Math.min(1.5, dpr)); land.height = Math.round(k.height * Math.min(1.5, dpr)); }
    const r = $('#stage').getBoundingClientRect();
    if (!r.width) return;
    vw = cv.width = Math.round(r.width * dpr); vh = cv.height = Math.round(r.height * dpr);
    T = Math.round(Math.max(38, Math.min(68, Math.min(r.width / 9.5, r.height / 7.5))) * dpr);
    /* com o celular deitado o direcional fica sobre o mapa: a câmera desconta esse espaço */
    inset = getComputedStyle($('.cross')).position === 'absolute' ? 190 * dpr : 0;
    light = Scene.make(vw / 8, vh / 8); lightG = light.getContext('2d');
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
      if (e.t === 'item') burst(h.x, h.y, '#ffe7a8', 8, 2);
      if (e.t === 'die') { fx.push({ k: 'die', x: e.x, y: e.y, id: e.kind, at: now, d: 420 }); burst(e.x, e.y, e.kind === 'brasa' ? '#ff8a30' : '#cfe6f2', E.MOBS[e.kind].boss ? 60 : 16, 4); }
      if (e.t === 'bolt') fx.push({ k: 'line', x: h.x, y: h.y, x2: e.x, y2: e.y, c: '#c9f2ff', jag: 1, at: now, d: 280 });
      if (e.t === 'arrow') fx.push({ k: 'line', x: e.x, y: e.y, x2: h.x, y2: h.y, c: '#f3e9d4', at: now, d: 180 });
      if (e.t === 'slam') { fx.push({ k: 'tiles', tiles: e.tiles, c: e.fire ? '#ff8a30' : '#fff', at: now, d: 320 }); if (!calm) shake = Math.max(shake, 4); for (const i of e.tiles) if (s.vis[i]) burst(i % W, i / W | 0, e.fire ? '#ff8a30' : '#cfc6b1', 5, 3); }
      if (e.t === 'fury') fx.push({ k: 'ring', x: h.x, y: h.y, at: now, d: 340 });
      if (e.t === 'dash') for (let i = 0; i < 4; i++) fx.push({ k: 'ghost', x: e.x + (h.x - e.x) * i / 4, y: e.y + (h.y - e.y) * i / 4, at: now + i * 25, d: 260 });
      if (e.t === 'swing') fx.push({ k: 'swing', w: e.w, x: h.x, y: h.y, a: Math.atan2(e.dy, e.dx), at: now, d: 200 });
      if (e.t === 'swing' || e.t === 'lunge') { const p = pos.get(e.t === 'swing' ? 0 : e.id); if (p) { p.x += e.dx * .45; p.y += e.dy * .45; if (e.dx) p.f = Math.sign(e.dx); } }
      if (e.t === 'wake') { const m = s.mobs.find(o => o.id === e.id); if (m) text(m.x, m.y, '!', '#ff7a66', 1.4); }
    }
  }

  function slide(id, x, y, dt) {
    let p = pos.get(id);
    if (!p) pos.set(id, p = { x, y, f: 1 });
    const k = calm ? 1 : 1 - Math.exp(-dt / 42), dx = x - p.x;
    if (Math.abs(dx) > .3) p.f = Math.sign(dx);
    p.far = Math.hypot(dx, y - p.y);
    p.x += dx * k; p.y += (y - p.y) * k;
    return p;
  }

  const isFloor = (x, y) => x >= 0 && y >= 0 && x < W && y < H && s.map[at(x, y)] !== E.WALL;
  const torchAt = (x, y) => !isFloor(x, y) && isFloor(x, y + 1) && hash(x, y) % 6 === 0;

  function tile(x, y, L, set, now) {
    const c = s.map[at(x, y)], px = x * T, py = y * T, n = hash(x, y), u = T / 16;
    if (c === E.WALL) {
      g.drawImage(set.top[n % 6], px, py);
      if (isFloor(x, y + 1)) {
        g.drawImage(set.face[n % 6], px, py);
        if (torchAt(x, y)) flame(px + T / 2, py + T * .56, T, L.fire, now + n * 50);
        else if (n % 11 === 0) {
          g.save(); g.translate(px + T * .36, py + T * .4); g.scale(T * .03, T * .03); g.lineWidth = 1.8; g.strokeStyle = L.fire + 'cc';
          const ids = Object.keys(Art.RUNE_PATHS); g.stroke(new Path2D(Art.RUNE_PATHS[ids[n % ids.length]])); g.restore();
        }
      }
      /* contorno claro onde a rocha encontra o piso */
      g.fillStyle = L.snowcap ? 'rgba(223,238,247,.8)' : 'rgba(255,240,215,.2)';
      if (isFloor(x, y - 1)) g.fillRect(px, py, T, u * 1.1);
      if (isFloor(x - 1, y)) g.fillRect(px, py, u * .7, T * (isFloor(x, y + 1) ? .3 : 1));
      if (isFloor(x + 1, y)) g.fillRect(px + T - u * .7, py, u * .7, T * (isFloor(x, y + 1) ? .3 : 1));
      return;
    }
    g.drawImage(set.floor[n % 10], px, py);
    /* sombra que a parede joga no chão */
    if (!isFloor(x, y - 1)) { g.fillStyle = 'rgba(5,4,16,.42)'; g.fillRect(px, py, T, u * 2); g.fillStyle = 'rgba(5,4,16,.22)'; g.fillRect(px, py + u * 2, T, u * 2.5); }
    if (!isFloor(x - 1, y)) { g.fillStyle = 'rgba(5,4,16,.28)'; g.fillRect(px, py, u * 1.8, T); }
    const mid = [px + T / 2, py + T / 2], oval = (col, rx, ry, dy) => { g.fillStyle = col; g.beginPath(); g.ellipse(mid[0], mid[1] + (dy || 0) * T, rx * T, ry * T, 0, 0, 7); g.fill(); };
    if (c === E.LAVA) {
      g.fillStyle = '#5c1409'; g.fillRect(px, py, T, T);
      const w = calm ? 0 : Math.sin(now / 700 + n) * .03;
      oval('#c93712', .47, .45); oval('#f2701d', .38 + w, .34 - w); oval('#ffb740', .22 - w, .16 + w, -.04); oval('#ffe58a', .09, .05, w);
    } else if (c === E.STAIRS) {
      const t = calm ? 0 : now / 900;
      oval('#1a1520', .46, .44); g.lineWidth = u * 1.4; g.strokeStyle = '#9a9384'; g.beginPath(); g.ellipse(mid[0], mid[1], T * .44, T * .42, 0, 0, 7); g.stroke();
      if (s.locked) { oval('#4b2226', .34, .32); g.strokeStyle = '#d8432f'; g.lineWidth = u * 1.2; g.beginPath(); g.moveTo(mid[0] - T * .16, mid[1] - T * .16); g.lineTo(mid[0] + T * .16, mid[1] + T * .16); g.moveTo(mid[0] + T * .16, mid[1] - T * .16); g.lineTo(mid[0] - T * .16, mid[1] + T * .16); g.stroke(); }
      else ['#2c7f8f', '#5dffb0', '#a46bff', '#e8fff6'].forEach((col, i) => { g.strokeStyle = col; g.lineWidth = u * 1.3; g.beginPath(); g.arc(mid[0], mid[1], T * (.34 - i * .085), t * (i + 1), t * (i + 1) + 4.4); g.stroke(); });
    } else if (c === E.WELL || c === E.DRYWELL) {
      oval('rgba(5,4,16,.5)', .44, .3, .16); oval('#5f5a5e', .42, .38); oval('#a49c90', .42, .36, -.05); oval('#17131c', .3, .25, -.05);
      if (c === E.WELL) { oval('#1f7d95', .27, .21, -.02); oval('#7ff0ff', .16 + (calm ? 0 : .02 * Math.sin(now / 400)), .1, -.04); }
    } else if (L.crystal && n % 17 === 0) {
      g.fillStyle = L.crystal; g.strokeStyle = 'rgba(10,8,20,.7)'; g.lineWidth = u * .5;
      [[.3, .8, .42], [.46, .86, .58], [.6, .82, .36]].forEach(([a, b, k]) => { g.globalAlpha = .85; g.beginPath(); g.moveTo(px + a * T, py + (b - k) * T); g.lineTo(px + (a + .07) * T, py + (b - k * .6) * T); g.lineTo(px + (a + .05) * T, py + b * T); g.lineTo(px + (a - .05) * T, py + b * T); g.lineTo(px + (a - .07) * T, py + (b - k * .6) * T); g.closePath(); g.fill(); g.stroke(); }); g.globalAlpha = 1;
    } else if (n % 41 === 0) { /* ossos */
      g.strokeStyle = '#d8d0b8'; g.lineCap = 'round'; g.lineWidth = u; g.beginPath(); g.moveTo(px + T * .3, py + T * .7); g.lineTo(px + T * .6, py + T * .55); g.moveTo(px + T * .34, py + T * .54); g.lineTo(px + T * .58, py + T * .74); g.stroke();
      g.fillStyle = '#d8d0b8'; g.beginPath(); g.arc(px + T * .68, py + T * .5, T * .1, 0, 7); g.fill(); g.fillStyle = '#231c24'; g.fillRect(px + T * .63, py + T * .48, u * .9, u * .9); g.fillRect(px + T * .7, py + T * .48, u * .9, u * .9);
    }
  }
  function flame(x, y, z, color, t) {
    const w = calm ? 0 : Math.sin(t / 90) * .02 + Math.sin(t / 37) * .012;
    g.fillStyle = '#2a1a18'; g.fillRect(x - z * .03, y, z * .06, z * .26); g.fillRect(x - z * .09, y - z * .01, z * .18, z * .06);
    [[color, .12, .32], ['#fff6d8', .06, .18]].forEach(([c, a, b]) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - a * z, y); g.quadraticCurveTo(x - a * z, y - b * z * .5, x + w * z, y - (b + w) * z); g.quadraticCurveTo(x + a * z, y - b * z * .5, x + a * z, y); g.quadraticCurveTo(x, y + z * .04, x - a * z, y); g.fill(); });
  }

  /* o desenho tem margem, então a figura ocupa um pouco mais que a casa */
  function draw(id, x, y, k, o) {
    o = o || {};
    const size = T * 1.22 * (k || 1), img = Art.sprite(id, size, o.weapon, o.white);
    g.save(); g.translate((x + .5) * T, (y + 1.03) * T);
    if (o.f === -1) g.scale(-1, 1);
    if (o.lean) g.rotate(o.lean);
    if (o.sq) g.scale(1 - o.sq * .5, 1 + o.sq);
    g.drawImage(img, -size / 2, -size); g.restore();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(60, now - prev); prev = now;
    if (!s) { const c = $('#land'); if (c.width > 1 && scrollY < c.clientHeight && !(calm && c.dataset.done === c.width + '')) { Scene.landscape(c, calm ? 9000 : now, innerWidth > 860); c.dataset.done = c.width; } return; }
    if (!vw || $('#game').hidden) return;
    autoWalk(now);
    const h = s.hero, L = Scene.REALMS[s.floor - 1], set = Scene.tiles(s.floor, T), hp = slide(0, h.x, h.y, dt);
    const fit = (c, view, size, left) => size <= view - left ? (size - view - left) / 2 : Math.max(-2.5 * T - left, Math.min(size - view + 2.5 * T, c - view / 2));
    const cx = fit(h.x * T + T / 2 - inset / 2, vw, W * T, inset), cy = fit(h.y * T + T / 2, vh, H * T, 0), fresh = !cam;
    if (!cam) cam = { x: cx, y: cy };
    const k = calm ? 1 : 1 - Math.exp(-dt / 110);
    cam.x += (cx - cam.x) * k; cam.y += (cy - cam.y) * k;
    shake = Math.max(0, shake - dt / 25);
    const ox = Math.round(-cam.x + (Math.random() - .5) * shake * dpr), oy = Math.round(-cam.y + (Math.random() - .5) * shake * dpr);
    const world = () => g.setTransform(1, 0, 0, 1, ox, oy), screen = () => g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true;
    screen(); g.fillStyle = '#060a14'; g.fillRect(0, 0, vw, vh); world();
    const x0 = Math.max(0, Math.floor(cam.x / T)), x1 = Math.min(W - 1, Math.ceil((cam.x + vw) / T)), y0 = Math.max(0, Math.floor(cam.y / T)), y1 = Math.min(H - 1, Math.ceil((cam.y + vh) / T));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (s.seen[at(x, y)]) tile(x, y, L, set, now);

    /* aviso de golpe: o preenchimento fica sob as figuras, o contorno por cima da luz */
    const pulse = calm ? .75 : .62 + .22 * Math.sin(now / 110), warn = fill => {
      for (const m of s.mobs) if (m.charge) for (const i of m.charge.tiles) {
        if (!s.vis[i]) continue;
        const x = i % W * T, y = (i / W | 0) * T, z = T * .06;
        if (fill) { g.fillStyle = 'rgba(255,44,24,' + (m.charge.t > 1 ? pulse * .5 : pulse) + ')'; g.fillRect(x + z, y + z, T - 2 * z, T - 2 * z); }
        else { g.strokeStyle = '#ff5a3c'; g.lineWidth = T * .045; g.strokeRect(x + z, y + z, T - 2 * z, T - 2 * z); }
      }
    };
    warn(true);
    for (const o of s.items) if (s.seen[at(o.x, o.y)]) { g.fillStyle = 'rgba(5,4,16,.35)'; g.beginPath(); g.ellipse((o.x + .5) * T, (o.y + .86) * T, T * .26, T * .09, 0, 0, 7); g.fill(); draw(o.kind === 'weapon' ? o.w : o.kind, o.x, o.y - .08 - (calm ? 0 : .04 * Math.sin(now / 400 + o.x)), .72); }
    for (const q of s.graves) if (s.vis[at(q.x, q.y)]) { g.globalAlpha = .4; draw('draugr', q.x, q.y + .2, .7); g.globalAlpha = 1; }

    const all = s.mobs.filter(m => s.vis[at(m.x, m.y)]).map(m => ({ m, p: slide(m.id, m.x, m.y, dt) }));
    for (const m of s.mobs) if (!s.vis[at(m.x, m.y)]) pos.set(m.id, { x: m.x, y: m.y, f: 1 });
    all.push({ m: null, p: hp }); all.sort((a, b) => a.p.y - b.p.y);
    for (const { m, p } of all) {
      const id = m ? m.id : 0, boss = m && E.MOBS[m.kind].boss, hit = now - (flash.get(id) || -1e9);
      const hop = calm ? 0 : Math.min(.14, (p.far || 0) * .3), breath = calm ? 0 : Math.sin(now / 330 + id * 2) * (m && !m.awake ? .012 : .028);
      const size = boss ? 1.7 : 1, f = m && Math.abs(hp.x - p.x) > .4 && m.awake ? Math.sign(hp.x - p.x) : p.f;
      g.fillStyle = 'rgba(5,4,16,.45)'; g.beginPath(); g.ellipse((p.x + .5) * T, (p.y + .93) * T, T * .36 * size, T * .12 * size, 0, 0, 7); g.fill();
      const o = { f, sq: breath, lean: m && m.charge && !calm ? Math.sin(now / 40) * .05 : hop * .5 * f, white: hit < 80, weapon: m ? '' : h.weapon };
      if (!m && s.over && !s.won) { g.globalAlpha = .55; draw(s.cls, p.x, p.y + .1, .95, { lean: 1.3, weapon: h.weapon }); g.globalAlpha = 1; continue; }
      if (m && m.kind === 'espectro') g.globalAlpha = .84;
      draw(m ? m.kind : s.cls, p.x, p.y - hop - (m && m.kind === 'espectro' && !calm ? .08 + .05 * Math.sin(now / 300) : 0), size, o);
      g.globalAlpha = 1;
    }

    /* luz: ambiente frio multiplicado por tochas, magia e lava */
    const lw = light.width, lh = light.height, q = lw / vw, flick = calm ? 1 : 1 + .035 * Math.sin(now / 95) + .025 * Math.sin(now / 41);
    lightG.globalCompositeOperation = 'source-over'; lightG.globalAlpha = 1; lightG.fillStyle = L.amb; lightG.fillRect(0, 0, lw, lh); lightG.globalCompositeOperation = 'lighter';
    const lamp = (x, y, r, color, a) => { r *= T * q; lightG.globalAlpha = Math.min(1, a); lightG.drawImage(halo(color), ((x + .5) * T + ox) * q - r, ((y + .5) * T + oy) * q - r, 2 * r, 2 * r); };
    lamp(hp.x, hp.y, 5.2 * flick, '#ffd9a0', .75);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = at(x, y); if (!s.seen[i]) continue;
      const c = s.map[i];
      if (c === E.WALL) { if (torchAt(x, y)) lamp(x, y + .3, 3 * flick, L.fire, .7); }
      else if (c === E.LAVA) lamp(x, y, 1.8, '#ff6a20', .55);
      else if (c === E.STAIRS) lamp(x, y, 2.4, s.locked ? '#d8432f' : '#5dffb0', .6);
      else if (c === E.WELL) lamp(x, y, 1.9, '#5fe0ff', .5);
      else if (L.crystal && hash(x, y) % 17 === 0) lamp(x, y, 1.6, L.crystal, .5);
    }
    for (const { m, p } of all) if (m) { if (m.kind === 'brasa' || m.burn) lamp(p.x, p.y, 2.2 * flick, '#ff8a30', .7); if (m.kind === 'espectro') lamp(p.x, p.y, 1.8, '#7fd8ff', .5); if (E.MOBS[m.kind].boss) lamp(p.x, p.y, 3, '#ff6a50', .4); }
    for (const e of fx) if (e.k === 'line' && e.jag) lamp(e.x2, e.y2, 3, '#a9f0ff', .9 * (1 - (now - e.at) / e.d));
    screen(); g.globalCompositeOperation = 'multiply'; g.drawImage(light, 0, 0, vw, vh); g.globalCompositeOperation = 'source-over'; world();

    /* neblina com borda macia */
    for (let i = 0; i < fogV.length; i++) {
      const v = s.vis[i] ? 0 : s.seen[i] ? .62 : 1;
      fogV[i] = fresh || calm ? v : fogV[i] + (v - fogV[i]) * Math.min(1, dt / 110);
      fogPx.data[i * 4] = 6; fogPx.data[i * 4 + 1] = 10; fogPx.data[i * 4 + 2] = 20; fogPx.data[i * 4 + 3] = fogV[i] * 255;
    }
    fogG.putImageData(fogPx, 0, 0); g.drawImage(fog, 0, 0, W * T, H * T);

    warn(false);
    if (aiming) for (let d = 0; d < 4; d++) for (let i = 1; i <= 2; i++) {
      const x = h.x + E.DX[d] * i, y = h.y + E.DY[d] * i;
      if (!isFloor(x, y) || E.mobAt(s, x, y)) break;
      g.fillStyle = 'rgba(93,255,176,.32)'; g.fillRect(x * T + T * .1, y * T + T * .1, T * .8, T * .8);
    }
    for (const { m, p } of all) {
      if (!m && h.wall) { g.strokeStyle = '#a9f0ff'; g.lineWidth = T * .06; g.globalAlpha = .9; g.beginPath(); g.arc((p.x + .5) * T, (p.y + .45) * T, T * .64, 0, 7); g.stroke(); g.globalAlpha = .16; g.fillStyle = '#a9f0ff'; g.fill(); g.globalAlpha = 1; }
      if (!m) continue;
      const boss = E.MOBS[m.kind].boss;
      if (m.stun && !m.charge) { g.fillStyle = 'rgba(169,230,255,.4)'; g.beginPath(); g.ellipse((p.x + .5) * T, (p.y + .8) * T, T * .42, T * .2, 0, 0, 7); g.fill(); }
      if (m.hp < m.max && !boss) { g.fillStyle = '#0c0a12'; g.fillRect((p.x + .12) * T, (p.y - .2) * T, T * .76, T * .11); g.fillStyle = '#ff5a48'; g.fillRect((p.x + .15) * T, (p.y - .175) * T, T * .7 * m.hp / m.max, T * .06); }
    }

    fx = fx.filter(e => now - e.at < e.d); g.textAlign = 'center'; g.lineCap = 'round';
    for (const e of fx) {
      const v = Math.max(0, (now - e.at) / e.d), X = (e.x + .5) * T, Y = (e.y + .5) * T;
      g.globalAlpha = 1 - v * v;
      if (e.k === 'text') {
        g.font = '800 ' + Math.round(T * .4 * e.size) + 'px "Alegreya Sans",sans-serif'; g.lineWidth = T / 10; g.lineJoin = 'round'; g.strokeStyle = '#0c0a12'; g.fillStyle = e.c;
        const y = Y - T * (.4 + (calm ? 0 : v * .6)); g.strokeText(e.t, X, y); g.fillText(e.t, X, y);
      } else if (e.k === 'die') { g.globalAlpha *= .8; draw(e.id, e.x, e.y - v * .3, (E.MOBS[e.id].boss ? 1.7 : 1) * (1 + v * .2), { white: 1 }); }
      else if (e.k === 'ghost') { g.globalAlpha *= .35; draw(s.cls, e.x, e.y, 1, { weapon: h.weapon, f: hp.f }); }
      else if (e.k === 'tiles') { g.fillStyle = e.c; g.globalAlpha *= .75; for (const i of e.tiles) if (s.seen[i]) g.fillRect(i % W * T, (i / W | 0) * T, T, T); }
      else if (e.k === 'ring') { g.strokeStyle = '#ff8a4a'; g.lineWidth = T * .22 * (1 - v); g.beginPath(); g.arc(X, Y, T * (.7 + v), 0, 7); g.stroke(); }
      else if (e.k === 'pillar') { g.globalCompositeOperation = 'lighter'; g.globalAlpha *= .7; g.drawImage(halo('#ffd75e'), X - T * .7, Y - T * 2.6, T * 1.4, T * 3.4); g.globalCompositeOperation = 'source-over'; }
      else if (e.k === 'swing') {
        g.save(); g.translate(X, Y); g.rotate(e.a); g.strokeStyle = g.fillStyle = '#fff4d8';
        if (e.w === 'lanca') { g.lineWidth = T * .12 * (1 - v); g.beginPath(); g.moveTo(T * .4, 0); g.lineTo(T * (1.4 + v), 0); g.stroke(); }
        else if (e.w === 'martelo') { g.lineWidth = T * .16 * (1 - v); g.beginPath(); g.arc(T, 0, T * (.2 + v * .6), 0, 7); g.stroke(); }
        else { const w = e.w === 'machado' ? 1.25 : .75; g.beginPath(); g.arc(0, 0, T * 1.15, -w, -w + 2 * w * Math.min(1, v * 1.8)); g.arc(0, 0, T * .82, -w + 2 * w * Math.min(1, v * 1.8), -w + 2 * w * Math.max(0, v * 1.8 - .8), true); g.fill(); }
        g.restore();
      } else {
        const X2 = (e.x2 + .5) * T, Y2 = (e.y2 + .5) * T, bolt = () => { g.beginPath(); g.moveTo(X, Y); if (e.jag) for (let i = 1; i < 7; i++) g.lineTo(X + (X2 - X) * i / 7 + (Math.random() - .5) * T * .5, Y + (Y2 - Y) * i / 7 + (Math.random() - .5) * T * .5); g.lineTo(X2, Y2); g.stroke(); };
        if (e.jag) { g.strokeStyle = '#5fc8ff88'; g.lineWidth = T * .2; bolt(); }
        g.strokeStyle = e.c; g.lineWidth = T * .06; bolt();
      }
      g.globalAlpha = 1;
    }
    sparks = sparks.filter(e => (e.life -= dt / 520) > 0).slice(-240);
    g.globalCompositeOperation = 'lighter';
    for (const e of sparks) { e.x += e.vx * dt / 1000; e.y += e.vy * dt / 1000; e.vy += dt / 130; g.globalAlpha = e.life; g.fillStyle = e.c; g.beginPath(); g.arc(e.x * T, e.y * T, e.z * T * e.life, 0, 7); g.fill(); }
    g.globalAlpha = 1;

    /* céu e tempo: a neve engrossa conforme o frio chega */
    screen();
    if (L.sky) { g.globalAlpha = L.sky; g.drawImage(Scene.aurora(calm ? 9000 : now), 0, -vh * .12, vw, vh * .62); g.globalAlpha = 1; }
    g.globalCompositeOperation = 'source-over';
    const cold = Math.min(1, s.ft / E.coldLimit(s));
    if (!calm) {
      const kind = cold > .85 ? 'snow' : L.air, up = kind === 'ember' || kind === 'spark', n = Math.round(motes.length * (kind === 'snow' ? .35 + .65 * cold : kind ? .4 : 0));
      g.fillStyle = kind === 'ember' ? '#ff9a4d' : kind === 'spark' ? L.fire : '#eef8ff';
      for (let i = 0; i < n; i++) {
        const m = motes[i], v = m[2], y = ((m[1] + now * v * (up ? -.00003 : .00005 + cold * .0001)) % 1 + 1) % 1, x = ((m[0] - now * v * .00007 * cold + Math.sin(now / 900 + i) * .01) % 1 + 1) % 1;
        g.globalAlpha = up ? .35 + .35 * Math.sin(now / 300 + i) : .7; g.beginPath(); g.arc(x * vw, y * vh, v * 1.5 * dpr, 0, 7); g.fill();
      }
      g.globalAlpha = 1;
    }
    const frost = Math.max(0, cold - .8) * 2.6, hurt = h.hp * 3 < h.max ? .35 : 0, edge = (col, a) => {
      const v = g.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * .42, vw / 2, vh / 2, Math.hypot(vw, vh) * .54); v.addColorStop(0, `rgba(${col},0)`); v.addColorStop(1, `rgba(${col},${a})`); g.fillStyle = v; g.fillRect(0, 0, vw, vh);
    };
    edge('2,4,12', .6); if (frost) edge('190,232,250', frost); if (hurt) edge('200,30,20', hurt);
    if (banner > 0) {
      banner -= dt;
      const R = E.REALMS[s.floor - 1], z = Math.min(vw / 9, 60 * dpr, vh / 8), y = vh * .66, b = g.createLinearGradient(0, 0, vw, 0);
      b.addColorStop(0, 'rgba(6,10,20,0)'); b.addColorStop(.25, 'rgba(6,10,20,.9)'); b.addColorStop(.75, 'rgba(6,10,20,.9)'); b.addColorStop(1, 'rgba(6,10,20,0)');
      g.globalAlpha = Math.min(1, Math.max(0, banner) / 500); g.fillStyle = b; g.fillRect(0, y, vw, z * 2.3);
      g.fillStyle = '#f4ead6'; g.font = Math.round(z) + 'px Metamorphous,Palatino,serif'; g.fillText(R.name, vw / 2, y + z * 1.15);
      g.font = '500 ' + Math.round(Math.min(18 * dpr, vw / 24)) + 'px "Alegreya Sans",sans-serif'; g.fillText(R.note, vw / 2, y + z * 1.85); g.globalAlpha = 1;
    }
  }
  requestAnimationFrame(frame);
  loadRank();
})();
