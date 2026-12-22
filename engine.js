/* Motor do jogo. Sem DOM e sem Math.random: a mesma semente com as mesmas ações
   gera sempre a mesma run. O navegador usa para jogar, a GitHub Action usa para conferir.
   Ao mudar qualquer regra aqui, aumente VERSION. */
(function (root) {
  'use strict';
  const VERSION = 3;
  const W = 31, H = 21, N = W * H;
  const WALL = 0, FLOOR = 1, STAIRS = 2, LAVA = 3, WELL = 4, DRYWELL = 5;
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  const A = { UP: 0, RIGHT: 1, DOWN: 2, LEFT: 3, WAIT: 4, POTION: 5, SKILL: 6, PICK1: 7, PICK2: 8, PICK3: 9, DASH: 10 };
  const MAX_ACTIONS = 9000;

  const REALMS = [
    { name: 'Midgard', note: 'O inverno chegou à terra dos homens.', cave: 0, mobs: ['draugr', 'lobo', 'corvo'] },
    { name: 'Alfheim', note: 'Luz clara: você enxerga mais longe.', cave: 0, vision: 2, mobs: ['lobo', 'corvo', 'arqueiro'] },
    { name: 'Svartalfheim', note: 'Túneis escuros. Fafnir guarda a passagem.', cave: 1, vision: -2, boss: 'fafnir', mobs: ['anao', 'arqueiro', 'draugr'] },
    { name: 'Vanaheim', note: 'Terra fértil: há mais hidromel por aqui.', cave: 0, potions: 2, mobs: ['lobo', 'arqueiro', 'troll'] },
    { name: 'Jotunheim', note: 'Poucos inimigos, todos enormes.', cave: 1, fewer: 3, mobs: ['troll', 'jotun', 'jotun'] },
    { name: 'Niflheim', note: 'O frio aperta mais cedo. Nidhogg rói as raízes.', cave: 1, cold: -60, boss: 'nidhogg', mobs: ['espectro', 'lobo', 'jotun'] },
    { name: 'Muspelheim', note: 'Pisar na lava queima.', cave: 0, lava: 1, mobs: ['brasa', 'brasa', 'anao', 'troll'] },
    { name: 'Helheim', note: 'Aqui os mortos podem se levantar de novo.', cave: 1, undead: 1, mobs: ['draugr', 'espectro', 'espectro', 'valquiria'] },
    { name: 'Asgard', note: 'Fenrir quebrou as correntes.', cave: 0, boss: 'fenrir', mobs: ['valquiria', 'jotun', 'brasa'] }
  ];

  const MOBS = {
    draugr: { name: 'Draugr', hp: 8, atk: 3, def: 0, xp: 4, ai: 'melee' },
    lobo: { name: 'Lobo', hp: 5, atk: 2, def: 0, xp: 3, ai: 'fast' },
    corvo: { name: 'Corvo', hp: 3, atk: 2, def: 0, xp: 2, ai: 'erratic' },
    arqueiro: { name: 'Elfo negro', hp: 6, atk: 2, def: 0, xp: 5, ai: 'ranged' },
    anao: { name: 'Anão ferreiro', hp: 10, atk: 3, def: 1, xp: 6, ai: 'melee' },
    troll: { name: 'Troll', hp: 15, atk: 7, def: 0, xp: 8, ai: 'smash' },
    jotun: { name: 'Jotun', hp: 19, atk: 8, def: 1, xp: 11, ai: 'sweep' },
    espectro: { name: 'Espectro', hp: 8, atk: 4, def: 0, xp: 7, ai: 'ghost' },
    brasa: { name: 'Brasa viva', hp: 7, atk: 8, def: 0, xp: 7, ai: 'burst' },
    valquiria: { name: 'Valquíria caída', hp: 13, atk: 5, def: 1, xp: 11, ai: 'fast' },
    fafnir: { name: 'Fafnir', hp: 52, atk: 7, def: 1, xp: 30, ai: 'fafnir', boss: 1 },
    nidhogg: { name: 'Nidhogg', hp: 115, atk: 13, def: 1, xp: 50, ai: 'nidhogg', boss: 1 },
    fenrir: { name: 'Fenrir', hp: 250, atk: 19, def: 2, xp: 100, ai: 'fenrir', boss: 1 }
  };

  const CLASSES = {
    b: { name: 'Berserker', hp: 28, atk: 5, def: 0, cd: 12, weapon: 'machado', skill: 'Fúria', desc: 'Golpeia todos os inimigos ao redor com dano dobrado.' },
    s: { name: 'Escudeira', hp: 30, atk: 4, def: 1, cd: 18, weapon: 'espada', skill: 'Muralha', desc: 'Por 3 turnos nada fere você, e quem ataca toma o golpe de volta.' },
    v: { name: 'Völva', hp: 22, atk: 3, def: 0, cd: 11, weapon: 'lanca', skill: 'Galdr', desc: 'Raios atingem os 2 inimigos mais próximos à vista.' }
  };

  const WEAPONS = {
    machado: { name: 'Machado', desc: 'Atinge também os dois lados do alvo com metade do dano' },
    lanca: { name: 'Lança', desc: 'Alcança 2 casas e atravessa quem estiver na frente' },
    martelo: { name: 'Martelo', desc: 'Metade dos golpes empurra o alvo e interrompe o ataque dele' },
    espada: { name: 'Espada', desc: '+15% de chance de golpe crítico' }
  };
  const WEAPON_IDS = Object.keys(WEAPONS);
  const DASH_CD = 6;

  /* saque: raridade define quantos atributos a peça tem */
  const RARITY = ['Comum', 'Mágico', 'Raro', 'Lendário'];
  const SLOTS = { weapon: 'Arma', armor: 'Armadura', charm: 'Amuleto' };
  const AFFIX = {
    atk: { text: v => '+' + v + ' de ataque', of: 'da Fúria', roll: (s, f) => 1 + ri(s, 2) + (f >> 2) },
    def: { text: v => '+' + v + ' de defesa', of: 'do Carvalho', roll: (s, f) => 1 + (f >> 3) },
    hp: { text: v => '+' + v + ' de vida máxima', of: 'do Urso', roll: (s, f) => 4 + f + ri(s, 4) },
    crit: { text: v => '+' + v + '% de golpe crítico', of: 'do Corvo', roll: s => 6 + ri(s, 7) },
    dodge: { text: v => '+' + v + '% de esquiva', of: 'da Raposa', roll: s => 4 + ri(s, 5) },
    leech: { text: v => 'Cada inimigo vencido cura ' + v, of: 'de Hel', roll: s => 1 + ri(s, 2) },
    burn: { text: () => 'Golpes queimam por 3 turnos', of: 'das Brasas', roll: () => 1 },
    cdr: { text: v => 'Habilidade recarrega ' + v + ' turno antes', of: 'das Nornas', roll: () => 1 },
    silver: { text: v => '+' + v + '% de prata', of: 'da Cobiça', roll: s => 20 + ri(s, 31) }
  };
  const AFFIX_IDS = Object.keys(AFFIX);
  const ARMORS = ['Gibão de couro', 'Cota de malha', 'Couraça de ferro'], CHARMS = ['Dente de lobo', 'Anel de prata', 'Pingente de osso'];
  const LEGENDS = {
    machado: 'Partidor de Raízes', lanca: 'Agulha do Destino', martelo: 'Voz da Tempestade', espada: 'Última Geada',
    armor: 'Pele do Primeiro Inverno', charm: 'Olho Oferecido'
  };

  const RUNES = {
    uruz: { name: 'Uruz', desc: '+8 de vida máxima e cura 8' },
    tiwaz: { name: 'Tiwaz', desc: '+2 de ataque' },
    isa: { name: 'Isa', desc: '+1 de defesa' },
    sowilo: { name: 'Sowilo', desc: '+12% de chance de golpe crítico' },
    thurisaz: { name: 'Thurisaz', desc: 'Quem acerta você sofre 2 de dano' },
    ansuz: { name: 'Ansuz', desc: 'Habilidade recarrega 2 turnos antes' },
    kenaz: { name: 'Kenaz', desc: 'Seus golpes queimam por 3 turnos' },
    hagalaz: { name: 'Hagalaz', desc: '+15% de chance de congelar o alvo' },
    algiz: { name: 'Algiz', desc: '+8% de chance de esquivar' },
    berkano: { name: 'Berkano', desc: 'Cada inimigo morto cura 1' },
    dagaz: { name: 'Dagaz', desc: 'O frio demora 50 turnos a mais' },
    fehu: { name: 'Fehu', desc: '+50% de prata encontrada' }
  };
  const RUNE_IDS = Object.keys(RUNES);
  const MAX_STACK = { algiz: 4, ansuz: 3, hagalaz: 3, isa: 5, sowilo: 5 };

  const at = (x, y) => y * W + x;
  const inside = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1;

  /* mulberry32, só com inteiros */
  function rnd(s) {
    s.r = (s.r + 0x6D2B79F5) | 0;
    let t = Math.imul(s.r ^ (s.r >>> 15), 1 | s.r);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  }
  const ri = (s, n) => rnd(s) % n;
  const chance = (s, pct) => ri(s, 100) < pct;
  const pick = (s, a) => a[ri(s, a.length)];

  function newGame(seed, cls) {
    if (!Object.prototype.hasOwnProperty.call(CLASSES, cls)) throw new Error('classe inválida');
    const c = CLASSES[cls];
    const s = {
      seed: seed >>> 0, r: seed | 0, cls, floor: 0, turn: 0, ft: 0, over: false, won: false, cause: '',
      map: null, seen: null, vis: null, mobs: [], items: [], graves: [], nextId: 1, locked: false,
      pending: null, picks: 0, silver: 0, kills: 0, points: 0, log: [], msgs: [], ev: [],
      hero: { x: 0, y: 0, hp: c.hp, max: c.hp, atk: c.atk, def: c.def, weapon: c.weapon, gear: { weapon: null, armor: null, charm: null }, lvl: 1, xp: 0, pot: 1, cd: 0, wall: 0, dash: 0, runes: {} }
    };
    descend(s);
    return s;
  }

  const say = (s, t) => { s.msgs.push(t); if (s.msgs.length > 40) s.msgs.shift(); };
  const has = (s, r) => s.hero.runes[r] || 0;
  const bonus = (s, k) => { const g = s.hero.gear; let v = 0; for (const o of [g.weapon, g.armor, g.charm]) if (o && o.aff[k]) v += o.aff[k]; return v; };
  const power = (s, slot) => { const o = s.hero.gear[slot]; return o ? o.pow : 0; };
  const burns = s => has(s, 'kenaz') + (bonus(s, 'burn') ? 1 : 0);
  const need = lvl => 8 + lvl * 10;
  const coldLimit = s => 230 + (REALMS[s.floor - 1].cold || 0) + 50 * has(s, 'dagaz');
  const heroAtk = s => s.hero.atk + power(s, 'weapon') + bonus(s, 'atk');
  const heroDef = s => s.hero.def + power(s, 'armor') + bonus(s, 'def');
  const skillCd = s => Math.max(4, CLASSES[s.cls].cd - 2 * has(s, 'ansuz') - bonus(s, 'cdr'));
  const mobAt = (s, x, y) => s.mobs.find(m => m.x === x && m.y === y && m.hp > 0);
  const walk = (s, x, y) => inside(x, y) && s.map[at(x, y)] !== WALL;
  const free = (s, x, y) => walk(s, x, y) && !mobAt(s, x, y) && !(s.hero.x === x && s.hero.y === y);

  function score(s) {
    return s.points * 5 + s.silver + (s.floor - 1) * 250 + (s.won ? 2000 + Math.max(0, 3000 - s.turn) : 0);
  }

  /* ---------- geração ---------- */
  function carveRooms(s, m) {
    const rooms = [];
    for (let i = 0; i < 90 && rooms.length < 9; i++) {
      const w = 4 + ri(s, 5), h = 3 + ri(s, 4), x = 1 + ri(s, W - w - 2), y = 1 + ri(s, H - h - 2);
      if (rooms.some(o => x <= o.x + o.w && x + w >= o.x && y <= o.y + o.h && y + h >= o.y)) continue;
      rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
      for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) m[at(a, b)] = FLOOR;
    }
    const link = (p, q) => {
      let x = p.cx, y = p.cy;
      const horizontal = ri(s, 2);
      const goX = () => { while (x !== q.cx) { m[at(x, y)] = FLOOR; x += x < q.cx ? 1 : -1; } };
      const goY = () => { while (y !== q.cy) { m[at(x, y)] = FLOOR; y += y < q.cy ? 1 : -1; } };
      if (horizontal) { goX(); goY(); } else { goY(); goX(); }
      m[at(x, y)] = FLOOR;
    };
    for (let i = 1; i < rooms.length; i++) link(rooms[i - 1], rooms[i]);
    for (let i = 0; i < 2; i++) link(pick(s, rooms), pick(s, rooms));
    return at(rooms[0].cx, rooms[0].cy);
  }
  function carveCave(s, m) {
    let x = W >> 1, y = H >> 1, n = 0;
    for (let i = 0; i < 20000 && n < 255; i++) {
      if (m[at(x, y)] === WALL) { m[at(x, y)] = FLOOR; n++; }
      const d = ri(s, 4), a = x + DX[d], b = y + DY[d];
      if (inside(a, b)) { x = a; y = b; }
      if (i % 220 === 219) { const o = floors(m); const p = pick(s, o); x = p % W; y = (p / W) | 0; }
    }
    return pick(s, floors(m));
  }
  const floors = m => { const o = []; for (let i = 0; i < N; i++) if (m[i] === FLOOR) o.push(i); return o; };

  function distances(map, from) {
    const d = new Int16Array(N).fill(-1), q = [from];
    d[from] = 0;
    for (let k = 0; k < q.length; k++) {
      const c = q[k];
      for (const o of [-W, 1, W, -1]) if (map[c + o] !== WALL && d[c + o] < 0) { d[c + o] = d[c] + 1; q.push(c + o); }
    }
    return d;
  }

  function spawn(s, kind, p, awake) {
    const k = MOBS[kind], f = s.floor - 1;
    const hp = k.boss ? k.hp : Math.round(k.hp * (100 + 37 * f) / 100);
    const m = { id: s.nextId++, kind, x: p % W, y: (p / W) | 0, hp, max: hp, atk: k.atk + (k.boss ? 0 : f + (f >> 1)), def: k.def, awake: !!awake, cd: 0, burn: 0, stun: 0, charge: null, phase: 0 };
    s.mobs.push(m);
    return m;
  }

  function forge(s, slot, min) {
    const f = s.floor, n = ri(s, 100), rar = Math.max(min, n < 48 ? 0 : n < 80 ? 1 : n < 95 ? 2 : 3);
    const g = { slot, rar: slot === 'charm' ? Math.max(1, rar) : rar, pow: 0, aff: {}, w: '', name: '' };
    if (slot === 'weapon') { g.w = pick(s, WEAPON_IDS); g.pow = 1 + (f >> 1); g.name = WEAPONS[g.w].name; }
    else if (slot === 'armor') { g.pow = (f + 3) >> 2; g.name = ARMORS[Math.min(2, (f - 1) / 3 | 0)]; }
    else g.name = pick(s, CHARMS);
    const pool = AFFIX_IDS.filter(k => k !== 'burn' || slot === 'weapon');
    for (let i = 0; i < g.rar; i++) { const k = pool.splice(ri(s, pool.length), 1)[0]; g.aff[k] = AFFIX[k].roll(s, f); if (i === 0) g.name += ' ' + AFFIX[k].of; }
    if (g.rar === 3) g.name = LEGENDS[g.w || slot];
    return g;
  }
  const worth = g => g ? g.pow * 3 + g.rar * 4 : 0;
  const scrap = (s, g) => 6 + s.floor * 3 + g.rar * 12;
  function drop(s, x, y, boss) {
    if (!boss && !chance(s, 11)) return;
    if (s.items.some(o => o.x === x && o.y === y) || s.map[at(x, y)] !== FLOOR) {
      const o = [0, 1, 2, 3].find(d => s.map[at(x + DX[d], y + DY[d])] === FLOOR && !s.items.some(i => i.x === x + DX[d] && i.y === y + DY[d]));
      if (o === undefined) return;
      x += DX[o]; y += DY[o];
    }
    const g = forge(s, pick(s, ['weapon', 'armor', 'charm', 'charm']), boss ? 2 : 0);
    s.items.push({ kind: 'gear', v: 0, x, y, g });
    s.ev.push({ t: 'loot', x, y, rar: g.rar });
  }
  function equip(s, g) {
    const h = s.hero, old = h.gear[g.slot];
    if (old && old.aff.hp) h.max -= old.aff.hp;
    h.gear[g.slot] = g;
    if (g.aff.hp) { h.max += g.aff.hp; h.hp += g.aff.hp; }
    h.hp = Math.max(1, Math.min(h.max, h.hp));
    if (g.w) h.weapon = g.w;
    say(s, g.name + ' em uso.');
  }

  function descend(s) {
    s.floor++; s.ft = 0; s.mobs = []; s.items = []; s.graves = [];
    const R = REALMS[s.floor - 1], m = new Uint8Array(N), h = s.hero;
    const start = R.cave ? carveCave(s, m) : carveRooms(s, m);
    s.map = m; s.seen = new Uint8Array(N); s.vis = new Uint8Array(N);
    h.x = start % W; h.y = (start / W) | 0;
    const d = distances(m, start);
    let far = start;
    for (let i = 0; i < N; i++) if (d[i] > d[far]) far = i;
    s.locked = !!R.boss;
    if (s.floor < 9) m[far] = STAIRS;
    const spots = floors(m).filter(i => d[i] > 5 && i !== far);
    const take = () => spots.length ? spots.splice(ri(s, spots.length), 1)[0] : start;
    if (R.boss) {
      let b = -1;
      for (const i of spots) if (b < 0 || d[i] > d[b]) b = i;
      spots.splice(spots.indexOf(b), 1);
      spawn(s, R.boss, b);
    }
    const n = 7 + s.floor - (R.fewer || 0) - (R.boss ? 2 : 0);
    for (let i = 0; i < n; i++) spawn(s, pick(s, R.mobs), take());
    const put = (kind, v) => { const p = take(); s.items.push({ kind, v, x: p % W, y: (p / W) | 0 }); };
    for (let i = 0; i < ri(s, 2) + (s.floor % 3 === 1 ? 1 : 0) + (R.potions || 0); i++) put('potion', 1);
    for (let i = 0; i < 4; i++) put('silver', 8 + ri(s, 10) + s.floor * 4);
    put('gear', 0); s.items[s.items.length - 1].g = forge(s, s.floor % 2 ? 'weapon' : 'armor', 0);
    m[take()] = WELL;
    if (R.lava) for (let i = 0; i < 26; i++) {
      /* a lava nunca fecha o caminho até a saída */
      const p = take();
      if (p === start) break;
      m[p] = LAVA;
      if (distances(m.map(c => c === LAVA ? WALL : c), start)[far] < 0) m[p] = FLOOR;
    }
    if (s.floor > 1) h.hp = Math.min(h.max, h.hp + Math.ceil(h.max / 6));
    say(s, R.name + '. ' + R.note);
    s.ev.push({ t: 'floor' });
    look(s);
  }

  /* ---------- visão ---------- */
  function los(s, x0, y0, x1, y1) {
    let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx - dy;
    while (x0 !== x1 || y0 !== y1) {
      const e2 = 2 * e;
      if (e2 > -dy) { e -= dy; x0 += sx; }
      if (e2 < dx) { e += dx; y0 += sy; }
      if (x0 === x1 && y0 === y1) return true;
      if (s.map[at(x0, y0)] === WALL) return false;
    }
    return true;
  }
  const vision = s => 7 + (REALMS[s.floor - 1].vision || 0);
  function look(s) {
    const r = vision(s), h = s.hero;
    s.vis.fill(0);
    for (let y = Math.max(0, h.y - r); y <= Math.min(H - 1, h.y + r); y++)
      for (let x = Math.max(0, h.x - r); x <= Math.min(W - 1, h.x + r); x++) {
        const a = x - h.x, b = y - h.y;
        if (a * a + b * b <= r * r + 1 && los(s, h.x, h.y, x, y)) { s.vis[at(x, y)] = 1; s.seen[at(x, y)] = 1; }
      }
  }

  /* ---------- combate ---------- */
  function hurtMob(s, m, dmg, tag) {
    m.hp -= dmg; m.awake = true;
    s.ev.push({ t: 'hit', x: m.x, y: m.y, id: m.id, v: dmg, tag });
    if (m.hp > 0) return;
    const k = MOBS[m.kind];
    s.kills++;
    const xp = m.risen ? 1 : k.xp;
    s.points += xp; s.hero.xp += xp;
    s.ev.push({ t: 'die', x: m.x, y: m.y, id: m.id, kind: m.kind });
    say(s, k.name + ' caiu.');
    const cure = has(s, 'berkano') + bonus(s, 'leech');
    if (cure) heal(s, cure);
    if (!m.risen) drop(s, m.x, m.y, k.boss && s.floor < 9);
    if (REALMS[s.floor - 1].undead && !m.risen && chance(s, 30)) s.graves.push({ x: m.x, y: m.y, t: 5 });
    if (k.boss) {
      s.locked = false;
      if (s.floor === 9) { s.won = true; s.over = true; s.cause = 'Fenrir foi vencido'; }
      else say(s, 'A passagem para ' + REALMS[s.floor].name + ' está aberta.');
    }
  }
  function strike(s, m, mult, tag, half) {
    let d = heroAtk(s) + ri(s, 3) - 1;
    const crit = chance(s, 5 + 12 * has(s, 'sowilo') + (s.hero.weapon === 'espada' ? 15 : 0) + bonus(s, 'crit'));
    d = d * mult * (crit ? 2 : 1);
    d = Math.max(1, (half ? d >> 1 : d) - m.def);
    if (burns(s)) m.burn = 3;
    if (chance(s, 15 * has(s, 'hagalaz'))) { m.stun = MOBS[m.kind].boss ? 1 : 2; }
    hurtMob(s, m, d, crit ? 'crit' : tag);
  }
  /* golpe comum: o desenho do ataque depende da arma */
  function attack(s, dir, m) {
    const h = s.hero, dx = DX[dir], dy = DY[dir], w = h.weapon;
    s.ev.push({ t: 'swing', dx, dy, w });
    strike(s, m, 1);
    if (w === 'machado') {
      for (const k of [1, -1]) { const o = mobAt(s, h.x + dx + k * dy, h.y + dy + k * dx); if (o) strike(s, o, 1, 'side', true); }
    } else if (w === 'lanca') {
      const o = mobAt(s, h.x + 2 * dx, h.y + 2 * dy);
      if (o && o !== m) strike(s, o, 1);
    } else if (w === 'martelo' && m.hp > 0 && !MOBS[m.kind].boss && chance(s, 50)) {
      m.charge = null;
      if (free(s, m.x + dx, m.y + dy)) { m.x += dx; m.y += dy; } else m.stun = Math.max(m.stun, 1);
      s.ev.push({ t: 'push', x: m.x, y: m.y });
    }
  }
  function heal(s, v) {
    const h = s.hero, g = Math.min(v, h.max - h.hp);
    if (g > 0) { h.hp += g; s.ev.push({ t: 'heal', v: g }); }
  }
  function hurtHero(s, raw, m, name, pure) {
    const h = s.hero;
    if (s.over) return;
    if (!pure) {
      if (h.wall > 0) {
        s.ev.push({ t: 'block' });
        if (m && m.hp > 0) hurtMob(s, m, Math.max(1, heroAtk(s) - m.def), 'thorn');
        return;
      }
      if (chance(s, Math.min(45, 8 * has(s, 'algiz') + bonus(s, 'dodge')))) { s.ev.push({ t: 'dodge' }); return; }
    }
    const d = pure ? raw : Math.max(1, raw + ri(s, 3) - 1 - heroDef(s));
    h.hp -= d;
    s.ev.push({ t: 'hurt', v: d });
    if (m && m.hp > 0 && has(s, 'thurisaz')) hurtMob(s, m, 2 * has(s, 'thurisaz'), 'thorn');
    if (h.hp <= 0 && !s.over) { h.hp = 0; s.over = true; s.cause = name; }
  }

  function skill(s) {
    const h = s.hero;
    if (h.cd > 0) return false;
    if (s.cls === 'b') {
      const t = s.mobs.filter(m => Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y)) === 1);
      if (!t.length) return false;
      s.ev.push({ t: 'fury' });
      for (const m of t) strike(s, m, 2);
    } else if (s.cls === 's') {
      h.wall = 3; s.ev.push({ t: 'wall' });
    } else {
      const t = s.mobs.filter(m => s.vis[at(m.x, m.y)])
        .map(m => ({ m, d: Math.abs(m.x - h.x) + Math.abs(m.y - h.y) }))
        .sort((a, b) => a.d - b.d || a.m.id - b.m.id).slice(0, 2);
      if (!t.length) return false;
      for (const { m } of t) {
        s.ev.push({ t: 'bolt', x: m.x, y: m.y });
        if (burns(s)) m.burn = 3;
        hurtMob(s, m, Math.max(1, heroAtk(s) + 1 + (h.lvl >> 1) - m.def), 'bolt');
      }
    }
    h.cd = skillCd(s) + 1;
    return true;
  }

  function pickup(s) {
    const h = s.hero, i = s.items.findIndex(o => o.x === h.x && o.y === h.y);
    if (i < 0) return;
    const o = s.items[i];
    if (o.kind === 'potion') {
      if (h.pot >= 4) { say(s, 'Você já carrega 4 hidroméis.'); return; }
      h.pot++; say(s, 'Hidromel guardado.');
    } else if (o.kind === 'silver') {
      const v = (o.v * (100 + 50 * has(s, 'fehu') + bonus(s, 'silver')) / 100) | 0;
      s.silver += v; say(s, '+' + v + ' de prata.');
    } else {
      const g = o.g, mine = h.gear[g.slot];
      if (g.rar > 0 || !mine || worth(g) > worth(mine)) { s.pending = { type: 'gear', g }; return; }
      const v = scrap(s, g); s.silver += v; say(s, g.name + ' virou ' + v + ' de prata.');
    }
    s.items.splice(i, 1);
    s.ev.push({ t: 'item', kind: o.kind });
  }

  const wellCost = s => 40 + s.floor * 10;
  function offerRune(s) {
    const pool = RUNE_IDS.filter(r => has(s, r) < (MAX_STACK[r] || 99)), opts = [];
    while (opts.length < 3) opts.push(pool.splice(ri(s, pool.length), 1)[0]);
    s.pending = { type: 'rune', opts };
  }
  function gainRune(s, id) {
    const h = s.hero;
    h.runes[id] = has(s, id) + 1;
    if (id === 'uruz') { h.max += 8; heal(s, 8); }
    if (id === 'tiwaz') h.atk += 2;
    if (id === 'isa') h.def += 1;
    say(s, 'Runa ' + RUNES[id].name + ' gravada.');
  }
  function checkLevel(s) {
    const h = s.hero;
    while (h.xp >= need(h.lvl)) {
      h.xp -= need(h.lvl); h.lvl++; h.max += 2; h.hp = Math.min(h.max, h.hp + 2); s.picks++;
      s.ev.push({ t: 'level' });
    }
    if (!s.pending && s.picks > 0 && !s.over) { s.picks--; offerRune(s); }
  }
  function choose(s, i) {
    const p = s.pending, h = s.hero;
    if (p.type === 'rune') { s.pending = null; gainRune(s, p.opts[i]); }
    else if (p.type === 'gear') {
      s.pending = null;
      if (i < 2) s.items = s.items.filter(o => o.x !== h.x || o.y !== h.y);
      if (i === 0) equip(s, p.g);
      if (i === 1) { s.silver += scrap(s, p.g); say(s, p.g.name + ' virou ' + scrap(s, p.g) + ' de prata.'); }
    }
    else {
      if (i === 0) {
        const c = Math.ceil(h.max * 3 / 10);
        if (h.hp <= c) return false;
        s.pending = null; h.hp -= c; s.map[at(h.x, h.y)] = DRYWELL; s.picks++;
      } else if (i === 1) {
        if (s.silver < wellCost(s)) return false;
        s.pending = null; s.silver -= wellCost(s); heal(s, h.max); s.map[at(h.x, h.y)] = DRYWELL;
        say(s, 'O poço curou suas feridas.');
      } else s.pending = null;
    }
    checkLevel(s);
    return true;
  }

  /* ---------- inimigos ---------- */
  function stepTo(s, m, dist, away) {
    let best = -1, bv = dist[at(m.x, m.y)];
    const o = ri(s, 4);
    for (let k = 0; k < 4; k++) {
      const d = (k + o) % 4, x = m.x + DX[d], y = m.y + DY[d];
      if (!free(s, x, y) || (s.map[at(x, y)] === LAVA && m.kind !== 'brasa')) continue;
      const v = dist[at(x, y)];
      if (away ? v > bv : v < bv) { bv = v; best = d; }
    }
    if (best < 0) return false;
    m.x += DX[best]; m.y += DY[best];
    return true;
  }
  const area = (s, x, y, r) => {
    const o = [];
    for (let b = y - r; b <= y + r; b++) for (let a = x - r; a <= x + r; a++) if (walk(s, a, b)) o.push(at(a, b));
    return o;
  };
  const prep = (s, m, tiles, dmg, t, extra) => { m.charge = Object.assign({ tiles, dmg, t: t || 1 }, extra); s.ev.push({ t: 'warn', id: m.id }); };

  function resolve(s, m) {
    const c = m.charge, h = s.hero, name = MOBS[m.kind].name;
    if (--c.t > 0) return;
    m.charge = null;
    s.ev.push({ t: 'slam', tiles: c.tiles, fire: !!c.fire });
    if (c.leap != null) {
      const spot = c.tiles.filter(i => free(s, i % W, (i / W) | 0))
        .sort((a, b) => Math.abs(a % W - c.leap % W) + Math.abs(((a / W) | 0) - ((c.leap / W) | 0)) - Math.abs(b % W - c.leap % W) - Math.abs(((b / W) | 0) - ((c.leap / W) | 0)) || a - b)[0];
      if (spot != null) { m.x = spot % W; m.y = (spot / W) | 0; }
    }
    if (c.tiles.includes(at(h.x, h.y))) hurtHero(s, c.dmg, m, name);
    if (c.die && m.hp > 0) { m.hp = 0; s.ev.push({ t: 'die', x: m.x, y: m.y, id: m.id, kind: m.kind }); }
    m.stun = Math.max(m.stun, c.rest == null ? 1 : c.rest);
  }
  function summon(s, m, kind, n) {
    const o = area(s, m.x, m.y, 2).filter(i => free(s, i % W, (i / W) | 0));
    for (let i = 0; i < n && o.length; i++) spawn(s, kind, o.splice(ri(s, o.length), 1)[0], true).risen = 1;
    s.ev.push({ t: 'howl', x: m.x, y: m.y });
  }

  function act(s, m, dist) {
    const h = s.hero, k = MOBS[m.kind], ai = k.ai;
    const dx = h.x - m.x, dy = h.y - m.y, near = Math.abs(dx) + Math.abs(dy);
    const sees = los(s, m.x, m.y, h.x, h.y);
    const bite = () => { s.ev.push({ t: 'lunge', id: m.id, dx, dy }); hurtHero(s, m.atk, m, k.name); };
    if (m.cd > 0) m.cd--;
    if (ai === 'melee') return near === 1 ? bite() : stepTo(s, m, dist);
    if (ai === 'fast') {
      if (near === 1) return bite();
      stepTo(s, m, dist);
      if (Math.abs(h.x - m.x) + Math.abs(h.y - m.y) > 1) stepTo(s, m, dist);
      return;
    }
    if (ai === 'erratic') {
      if (near === 1 && chance(s, 70)) return bite();
      if (chance(s, 60)) return stepTo(s, m, dist);
      const d = ri(s, 4);
      if (free(s, m.x + DX[d], m.y + DY[d])) { m.x += DX[d]; m.y += DY[d]; }
      return;
    }
    if (ai === 'ranged') {
      if (near <= 2 && m.cd === 0 && stepTo(s, m, dist, true)) { m.cd = 2; return; }
      if ((dx === 0 || dy === 0) && near <= 6 && sees) { s.ev.push({ t: 'arrow', x: m.x, y: m.y }); return hurtHero(s, m.atk, m, k.name); }
      return stepTo(s, m, dist);
    }
    if (ai === 'smash' || ai === 'sweep') {
      if (near !== 1) return stepTo(s, m, dist);
      const t = ai === 'smash' ? [[dx, dy], [2 * dx, 2 * dy]] : [[dx, dy], [dx + dy, dy + dx], [dx - dy, dy - dx]];
      return prep(s, m, t.map(p => [m.x + p[0], m.y + p[1]]).filter(p => walk(s, p[0], p[1])).map(p => at(p[0], p[1])), m.atk);
    }
    if (ai === 'ghost') {
      if (near === 1) return bite();
      if (m.cd > 0) return;
      const horiz = Math.abs(dx) >= Math.abs(dy), x = m.x + (horiz ? Math.sign(dx) : 0), y = m.y + (horiz ? 0 : Math.sign(dy));
      if (inside(x, y) && !mobAt(s, x, y)) { m.x = x; m.y = y; }
      m.cd = chance(s, 35) ? 2 : 0;
      return;
    }
    if (ai === 'burst') {
      if (near > 1) return stepTo(s, m, dist);
      return prep(s, m, area(s, m.x, m.y, 1), m.atk, 2, { die: 1, fire: 1 });
    }
    if (ai === 'fafnir') {
      if (m.cd === 0 && (dx === 0 || dy === 0) && near <= 7 && sees) {
        const a = Math.sign(dx), b = Math.sign(dy), t = [];
        for (let i = 1; i <= 7 && walk(s, m.x + a * i, m.y + b * i); i++) t.push(at(m.x + a * i, m.y + b * i));
        m.cd = 5;
        return prep(s, m, t, m.atk + 3, 1, { fire: 1 });
      }
      return near === 1 ? bite() : stepTo(s, m, dist);
    }
    if (ai === 'nidhogg') {
      if (m.phase < 3 && m.hp * 4 < m.max * (4 - m.phase)) { m.phase++; say(s, 'Nidhogg chama os mortos.'); return summon(s, m, 'draugr', 2); }
      if (near <= 2 && m.cd === 0) { m.cd = 5; return prep(s, m, area(s, m.x, m.y, 1), m.atk + 3); }
      return near === 1 ? bite() : stepTo(s, m, dist);
    }
    /* fenrir */
    if (m.phase < 2 && m.hp * 3 < m.max * (3 - m.phase)) { m.phase++; say(s, 'Fenrir uiva e a matilha responde.'); return summon(s, m, 'lobo', 2); }
    if (m.cd === 0 && near >= 2 && near <= 7 && sees) { m.cd = 6; return prep(s, m, area(s, h.x, h.y, 1), m.atk + 4, 2, { leap: at(h.x, h.y) }); }
    if (near === 1) return bite();
    stepTo(s, m, dist);
    if (m.phase === 2 && Math.abs(h.x - m.x) + Math.abs(h.y - m.y) > 1) stepTo(s, m, dist);
  }

  function world(s) {
    const h = s.hero, dist = distances(s.map, at(h.x, h.y));
    for (const m of s.mobs.slice()) {
      if (s.over) break;
      if (m.hp <= 0) continue;
      if (m.burn > 0) { m.burn--; hurtMob(s, m, 1 + burns(s), 'burn'); if (m.hp <= 0) continue; }
      if (m.stun > 0) { m.stun--; continue; }
      if (m.charge) { resolve(s, m); continue; }
      if (!m.awake) {
        const d = Math.abs(m.x - h.x) + Math.abs(m.y - h.y);
        if (d <= 7 && s.vis[at(m.x, m.y)]) { m.awake = true; s.ev.push({ t: 'wake', id: m.id }); }
        continue;
      }
      act(s, m, dist);
    }
    s.mobs = s.mobs.filter(m => m.hp > 0);
    if (s.over) return;
    for (const g of s.graves) g.t--;
    for (const g of s.graves) if (g.t === 0 && free(s, g.x, g.y)) {
      spawn(s, 'draugr', at(g.x, g.y), true).risen = 1; say(s, 'Um morto se levanta.');
    }
    s.graves = s.graves.filter(g => g.t > 0);
    const over = s.ft - coldLimit(s);
    if (over === -30) say(s, 'O vento aumenta. O frio está chegando.');
    if (over >= 0 && over % 4 === 0) hurtHero(s, 1 + (s.floor >> 2) + ((over / 80) | 0), null, 'Frio do Fimbulvetr', true);
  }

  /* Executa uma ação. Devolve false se ela não for possível agora (nada muda). */
  function step(s, a) {
    if (s.over || s.log.length >= MAX_ACTIONS) return false;
    s.ev = [];
    const h = s.hero;
    if (s.pending) {
      if (a < 7 || a > 9 || !choose(s, a - 7)) return false;
      s.log.push(a);
      return true;
    }
    if (!(a >= 0 && a <= 6) && !(a >= 10 && a <= 13)) return false;
    let down = false;
    const land = () => {
      pickup(s);
      const c = s.map[at(h.x, h.y)];
      if (c === LAVA) hurtHero(s, 3, null, 'Lava de Muspelheim', true);
      if (c === WELL && !s.over) s.pending = { type: 'well' };
      if (c === STAIRS) { if (s.locked) say(s, 'A passagem está selada. Vença o guardião.'); else down = true; }
    };
    if (a < 4) {
      const x = h.x + DX[a], y = h.y + DY[a];
      let m = mobAt(s, x, y);
      if (!m && h.weapon === 'lanca' && walk(s, x, y)) { const o = mobAt(s, x + DX[a], y + DY[a]); if (o && s.vis[at(o.x, o.y)]) m = o; }
      if (m) attack(s, a, m);
      else if (!walk(s, x, y)) return false;
      else { h.x = x; h.y = y; land(); }
    } else if (a >= A.DASH) {
      const d = a - A.DASH, x = h.x, y = h.y;
      if (h.dash > 0) return false;
      for (let i = 0; i < 2 && free(s, h.x + DX[d], h.y + DY[d]); i++) { h.x += DX[d]; h.y += DY[d]; }
      if (h.x === x && h.y === y) return false;
      h.dash = DASH_CD + 1;
      s.ev.push({ t: 'dash', x, y });
      land();
    } else if (a === A.POTION) {
      if (!h.pot || h.hp >= h.max) return false;
      h.pot--; heal(s, Math.ceil(h.max * 40 / 100));
    } else if (a === A.SKILL && !skill(s)) return false;
    s.log.push(a); s.turn++; s.ft++;
    if (h.cd > 0) h.cd--;
    if (h.dash > 0) h.dash--;
    if (down) { descend(s); return true; }
    s.mobs = s.mobs.filter(m => m.hp > 0);
    if (!s.over) { look(s); world(s); }
    if (h.wall > 0) h.wall--;
    if (!s.over) { if (s.turn % 14 === 0 && s.ft < coldLimit(s)) heal(s, 1); checkLevel(s); }
    return true;
  }

  /* ---------- registro da run ---------- */
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function encode(log) {
    let out = '', bits = 0, n = 0;
    const push = v => { bits = (bits << 4) | v; n += 4; while (n >= 6) { n -= 6; out += B64[(bits >> n) & 63]; } bits &= 63; };
    for (const a of log) push(a);
    push(15);
    if (n) out += B64[(bits << (6 - n)) & 63];
    return out;
  }
  function decode(str) {
    const o = []; let bits = 0, n = 0;
    for (const c of str) {
      const v = B64.indexOf(c);
      if (v < 0) throw new Error('registro inválido');
      bits = (bits << 6) | v; n += 6;
      while (n >= 4) { n -= 4; const a = (bits >> n) & 15; if (a === 15) return o; o.push(a); }
      bits &= 63;
    }
    return o;
  }
  function replay(seed, cls, str) {
    const s = newGame(seed, cls);
    for (const a of decode(str)) if (!step(s, a)) throw new Error('ação impossível na run');
    if (!s.over) throw new Error('a run não terminou');
    return s;
  }

  root.Engine = {
    VERSION, W, H, WALL, FLOOR, STAIRS, LAVA, WELL, DRYWELL, DX, DY, A, REALMS, MOBS, CLASSES, RUNES, WEAPONS, RARITY, SLOTS, AFFIX, scrap, power, bonus, vision,
    newGame, step, score, need, coldLimit, heroAtk, heroDef, skillCd, wellCost, encode, decode, replay, at, walk, mobAt, distances
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
